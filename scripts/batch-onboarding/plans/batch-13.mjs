// PLAN for app "Batch 13" = SharePoint folder CEAP-Batch3 (the folder number is NOT the app batch number; the user said "batch3 = 13").
// Used on 2026-12-21. Topic = one video + the study files that belong with it. Titles come from the SharePoint file names, not from watching.
export const BATCH_NAME = 'Batch 13'
export const SOURCE_FOLDER = 'finops/courses/CEAP/CEAP-Batch3' // inside the Documents library of the site Website-Content-FinOps
export const SITE = 'https://cloudcadretech.sharepoint.com/sites/Website-Content-FinOps'

// Month key -> the month (course section) TITLE in the app. Looked up by title, so no ids to copy.
export const MONTHS = {
  m1: 'Cloud basics: AWS, Azure and Linux',
}

// [title shown to students, month, video file name | null, [[study file name, title shown], ...]]
export const TOPICS = [
  ['Session 1: Basics of cloud computing', 'm1', 'Session 1 - Basics of Cloud Computing.mp4', [
    ['Session -1 - Cloud Computing Fundamentals and Overview of AWS.pdf', 'Slides: cloud computing fundamentals and an AWS overview'],
    ['Creating AWS Free Tier Account.pdf', 'Creating an AWS Free Tier account'],
  ]],
  ['Session 2: Cloud deployment and service models', 'm1', 'Session 2 - Cloud Deployment and Service Models.mp4', []],
  ['Session 3: AWS EC2', 'm1', 'Session 3 - AWS EC2.mp4', []],
  ['Session 4: EC2 hands-on and auto scaling', 'm1', 'Session 4 - EC2 handson and Autoscalling.mp4', []],
  ['Session 5: Azure fundamentals', 'm1', 'Session 5 - Azure Fundamentals.mp4', []],
  ['Session 6: AWS VPC hands-on', 'm1', 'Session 6 - AWS VPC Handson.mp4', []],
  ['Session 7: AWS VPC fundamentals', 'm1', 'Session 7 - AWS VPC Fundamentals.mp4', []],
  ['Session 8: VPC flow logs', 'm1', 'Session 8 - VPC FlowLogs.mp4', []],
  ['Session 9: Amazon S3', 'm1', 'Session - 9 - AWS S3 Service.mp4', [
    ['Amazon_S3_Presentation.pptx', 'Slides: Amazon S3'],
    ['AWS_S3_Overview.pptx', 'Slides: Amazon S3 overview'],
  ]],
  ['Session 10: S3 static website hosting', 'm1', 'Session - 10 - AWS S3 static website hosting.mp4', []],
  ['Session 11: Amazon EFS in detail', 'm1', 'Session - 11 - AWS EFS in detail.mp4', [
    ['EFS.pdf', 'Slides: Amazon EFS'],
    ['EFS In Detail.pdf', 'Slides: Amazon EFS in detail'],
    ['Mount Amazon EFS Drive on EC2 Ubuntu Linux using NFS Utils.pdf', 'Mount an EFS drive on Ubuntu EC2'],
    ['EFS Mount Updated.docx', 'Mount an EFS drive on EC2 (updated steps)'],
  ]],
  ['Session 12: AWS IAM', 'm1', 'Session - 12 - AWS IAM.mp4', [
    ['IAM.pdf', 'Slides: IAM'],
    ['IAM Detailed.pdf', 'Slides: IAM in detail'],
    ['IAM (2).pptx', 'Slides: IAM, second deck'],
    ['IAM AWS Re invent.pdf', 'Slides: IAM, AWS re:Invent'],
  ]],
]

// Study files with no video of their own: one "Batch files" topic at the end of month 1 (the app's own convention).
// The two Vagrant files go here: no Vagrant video is in this folder (Session 2 is cloud deployment models).
export const BATCH_FILES = {
  month: 'm1',
  files: [
    ['Session 2 - Virtualisation using Vagrant.pdf', 'Virtualisation using Vagrant'],
    ['Vagrant Setup.pdf', 'Vagrant setup'],
  ],
}

// The same document twice (a PDF of the same deck exists), so only the PDF is added.
// "Vagrantfile" is a plain config file with no extension: it cannot open on screen, so it is left out on purpose.
export const SKIP = [
  'EFS.pptx', 'EFS In Detail.pptx', 'IAM.pptx', 'IAM AWS Re invent.pptx',
  'Mount Amazon EFS Drive on EC2 Ubuntu Linux using NFS Utils.docx',
  'Vagrantfile',
]
