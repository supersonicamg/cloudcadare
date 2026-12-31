import { describe, expect, it } from 'vitest'
import { arrivals, classDate, cleanName, fileKind, parseFolderLink, pickMonth, planImport, sessionNumber, sessionTitle, type LibraryFile } from './library'

const site = 'https://contoso.sharepoint.com/sites/Website-Content'

describe('parseFolderLink', () => {
  it('reads the address bar in its two forms', () => {
    const want = { siteUrl: site, folder: 'finops/courses/CEAP-Batch4' }
    expect(parseFolderLink(`${site}/Shared%20Documents/finops/courses/CEAP-Batch4`)).toEqual(want)
    expect(parseFolderLink(`${site}/Shared%20Documents/Forms/AllItems.aspx?id=%2Fsites%2FWebsite-Content%2FShared%20Documents%2Ffinops%2Fcourses%2FCEAP-Batch4&viewid=abc`)).toEqual(want)
  })
  it('reads a OneDrive folder, a site alone and a sharing link', () => {
    expect(parseFolderLink('https://contoso-my.sharepoint.com/personal/info_x/Documents/Recordings')).toEqual({ siteUrl: 'https://contoso-my.sharepoint.com/personal/info_x', folder: 'Recordings' })
    expect(parseFolderLink(site)).toEqual({ siteUrl: site, folder: '' })
    expect(parseFolderLink('https://contoso.sharepoint.com/:f:/s/Website-Content/Eabc?e=1')).toHaveProperty('shareUrl')
  })
  it('refuses other hosts, other libraries and tricks', () => {
    for (const bad of ['nonsense', 'http://contoso.sharepoint.com/sites/a/Shared%20Documents', 'https://sharepoint.com.evil.com/sites/a', 'https://contoso.sharepoint.com/sites/a/SitePages/x.aspx', `${site}/Shared%20Documents/a/..%2F..%2Fb`]) {
      expect(parseFolderLink(bad)).toBeNull()
    }
  })
})

describe('names', () => {
  it('finds the session number the client writes in many ways', () => {
    expect(['Session 1 - Basics.mp4', 'Session -1 - Cloud.pptx', 'Session - 10 - Entra ID.mp4', 'Session - 4 Azure.mp4', 'Session 7 Azure VM.mp4', 'Day_3.mp4', '03 - IAM.mp4'].map(sessionNumber))
      .toEqual([1, 1, 10, 4, 7, 3, 3])
    expect(['NETWORKING FUNDAMENTALS.docx', 'azure-01-entry.docx', 'AWS Batch 4-20240217_104255-Meeting Recording.mp4'].map(sessionNumber)).toEqual([null, null, null])
  })
  it('cleans titles and reads class dates', () => {
    expect(cleanName('Session - 10 - Entra ID - Identity and security.mp4')).toBe('Entra ID - Identity and security')
    expect(cleanName('AWS DevOps-20240217_104255-Meeting Recording.mp4')).toBe('AWS DevOps')
    expect(classDate({ name: 'x-20261212_100503-Meeting Recording.mp4', createdAt: '2027-01-01T00:00:00Z' })).toBe('2026-12-12T04:35:03.000Z')
  })
  it('knows what can be added', () => {
    const k = (name: string, size = 10) => fileKind({ name, mimeType: null, size })
    expect([k('a.mp4'), k('a.pdf'), k('a.png'), k('a.docx'), k('a.zip'), k('Vagrantfile'), k('a.pdf', 500 * 1024 * 1024)]).toEqual(['video', 'pdf', 'image', 'office', 'file', 'unsupported', 'unsupported'])
  })
})

const f = (name: string, folder = ''): LibraryFile => ({ driveId: 'd', itemId: name, name, mimeType: null, size: 1000, createdAt: '2026-11-01T00:00:00Z', folder })

describe('planImport', () => {
  const files = [
    f('Session 2 - Cloud Deployment and Service Models.mp4', 'Videos'),
    f('Session 1 - Basics of Cloud Computing.mp4', 'Videos'),
    f('Session 8 - Azure Blob Storage.mp4', 'Videos'),
    f('Session 2 - Virtualisation using Vagrant.docx', 'Study Materials'),
    f('Azure_Blob_Storage_lab.docx', 'Study Materials'),
    f('Creating AWS Free Tier Account.docx', 'Study Materials'),
    f('Creating AWS Free Tier Account.pdf', 'Study Materials'),
    f('Vagrantfile', 'Study Materials'),
  ]

  it('sorts videos into sessions and places files by number, then words', () => {
    const p = planImport(files, [])
    expect(p.sessions.map((s) => [s.number, s.files.map((x) => x.name)])).toEqual([
      [1, []], [2, ['Session 2 - Virtualisation using Vagrant.docx']], [8, ['Azure_Blob_Storage_lab.docx']],
    ])
    expect(p.sessions.map((s) => s.title)).toEqual(['Session 1: Basics of Cloud Computing', 'Session 2: Cloud Deployment and Service Models', 'Session 8: Azure Blob Storage'])
    expect(p.loose.map((x) => x.name)).toEqual(['Creating AWS Free Tier Account.pdf'])
    expect(p.skipped.map((x) => x.why)).toEqual(['has_pdf', 'unsupported'])
  })
  it('leaves what is already there, and adds new files to an existing session', () => {
    const p = planImport(files, [{ lessonId: 'L2', title: 'Deployment models', number: 2, keys: ['d:Session 1 - Basics of Cloud Computing.mp4'], names: ['Session 2 - Cloud Deployment and Service Models.mp4'] }])
    expect(p.already).toHaveLength(2)
    expect(p.sessions.map((s) => s.key)).toEqual(['old:L2', 'new:Session 8 - Azure Blob Storage.mp4'])
  })
})

describe('adding by itself', () => {
  const at = '2026-12-31T10:00:00Z'
  const now = Date.parse('2026-12-31T12:00:00Z')

  it('takes only arrivals: not what was there, not a file still changing, and one copy of a video', () => {
    const files = [
      f('held-back-cost-report.xlsx'),
      f('FinOps Session - 1.mp4'),
      f('FinOps Session - 1 copy.mp4'),
      { ...f('still-uploading.mp4'), size: 2000, modifiedAt: '2026-12-31T11:55:00Z' },
      { ...f('notes.pdf'), modifiedAt: at },
    ]
    expect(arrivals(files, new Set(['d:held-back-cost-report.xlsx']), now).map((x) => x.name)).toEqual(['FinOps Session - 1.mp4', 'notes.pdf'])
  })

  it('does not add the same recording again under another name', () => {
    const p = planImport([f('Copy of class.mp4')], [{ lessonId: 'L1', title: 'Class', number: null, keys: [], names: [], sizes: [1000] }])
    expect(p.sessions).toEqual([])
    expect(p.already).toHaveLength(1)
  })

  it('names a series of its own and a bare Teams recording so students can tell them apart', () => {
    expect(sessionTitle('FinOps Session - 2.mp4')).toBe('FinOps Session 2')
    expect(sessionTitle('Session 4 - Azure.mp4')).toBe('Session 4: Azure')
    expect(sessionTitle('Batch 1 and 2 Combined-20261220_114446-Meeting Recording.mp4', at)).toBe('Class recording (20 Dec)')
  })

  it('puts a video under the month that shares its subject', () => {
    const months = [{ id: 'a', title: 'Cloud basics: AWS, Azure and Linux' }, { id: 'b', title: 'FinOps and cloud costs' }]
    expect(pickMonth('FinOps Session - 1.mp4', months, 'a')).toBe('b')
    expect(pickMonth('Session 13 - AWS Lambda.mp4', months, 'a')).toBe('a')
  })
})
