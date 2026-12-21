// PLAN for app "Batch 12" = SharePoint folder CEAP-Batch2 (the folder number is NOT the app batch number; the user said "batch2 = 12").
// Written 2026-12-21 from plans/batch-11.mjs. Topic = one video + the study files that belong with it. Titles come from the SharePoint file names, not from watching.
export const BATCH_NAME = 'Batch 12'
export const SOURCE_FOLDER = 'finops/courses/CEAP/CEAP-Batch2' // inside the Documents library of the site Website-Content-FinOps
export const SITE = 'https://cloudcadretech.sharepoint.com/sites/Website-Content-FinOps'

// Month key -> the month (course section) TITLE in the app. Looked up by title, so no ids to copy.
export const MONTHS = {
  m1: 'Cloud basics: AWS, Azure and Linux',
  m2: 'FinOps and cloud costs',
  m4: 'Design, defend, get hired',
}

// [title shown to students, month, video file name | null, [[study file name, title shown], ...]]
export const TOPICS = [
  // ---------- Month 1: Azure sessions 1 to 10 (June to July 2026 classes)
  ['Session 1: CEAP overview', 'm1', 'Session 1 - CEAP Overview 07 Jun 2026.mp4', []],
  ['Session 2: Azure fundamentals', 'm1', 'Session 2 - Azure Fundamentals 13 Jun 2026.mp4', [
    ['Azure_Fundamentals.pptx', 'Slides: Azure fundamentals'],
    ['Azure Fundamentals (AZURE).docx', 'Azure fundamentals notes'],
    ['Azure Fundamentals Interview Q&A.docx', 'Azure fundamentals: interview questions'],
    ['Azure-shared-responsibility-Model.png', 'Azure shared responsibility model'],
  ]],
  ['Session 3: Azure virtual machines', 'm1', 'Session 3 - Virtual Machine - 14 Jun 2026.mp4', [
    ['Azure Virtual Machine Interview Q&A.docx', 'Azure virtual machines: interview questions'],
  ]],
  ['Session 4: Azure virtual machines, demo', 'm1', 'Session 4 - Virtual Machine Demo - 20 Jun 2026.mp4', []],
  ['Session 5: Azure virtual network', 'm1', 'Session 5 - Virtual Network - 21 Jun 2026.mp4', [
    ['Azure Virtual Network (VNet) Interview Q&A.docx', 'Azure virtual network: interview questions'],
    ['Networking Basics.docx', 'Networking basics'],
    ['IP Address Classes.docx', 'IP address classes'],
  ]],
  ['Session 6: Cloud Adoption Framework (CAF)', 'm1', 'Session 6 - CAF - 27 Jun 2026.mp4', [
    ['Cloud Adoption Framework (CAF).docx', 'Cloud Adoption Framework (CAF) notes'],
    ['CAF Interview Questions and Answers.docx', 'CAF: interview questions and answers'],
    ['CAF_WAF_WAR_Guide.docx', 'CAF, WAF and WAR: guide'],
  ]],
  ['Session 7: Well-Architected Framework (WAF)', 'm1', 'Session 7 - WAF - 28 June 2026.mp4', [
    ['Azure Well-Architected Framework (WAF).docx', 'Azure Well-Architected Framework (WAF) notes'],
    ['Session 7 - WAF - Architecture - 28 June 2026.mp4.png', 'Architecture diagram from the session'],
  ]],
  ['Session 8: Well-Architected Review (WAR)', 'm1', 'Session 8 - WAR - 04 Jul 2026.mp4', [
    ['Azure Well-Architected Review (WAR).docx', 'Azure Well-Architected Review (WAR) notes'],
    ['Well_Architected_Review_Playbook.docx', 'Well-Architected Review: playbook'],
    ['Well_Architected_Review_Question_Bank.xlsx', 'Well-Architected Review: question bank'],
  ]],
  ['Session 9: Azure storage', 'm1', 'Session 9 - Azure Storage - 05 Jul 2026.mp4', [
    ['Azure_Storage_Complete_Reference.docx', 'Azure storage: complete reference'],
  ]],
  ['Session 10: Azure availability sets and VMSS', 'm1', 'Session 10  - Azure Availability Set & VMSS v1 - 12 Jul 2026.mp4', [
    ['Azure_VMSS_AvailabilitySets_Training.docx', 'Availability sets and VMSS: training notes'],
    ['Azure_VMSS_AS_Implementation_Guide.docx', 'Availability sets and VMSS: implementation guide'],
  ]],

  // ---------- Month 2: FinOps and cloud costs (in class order)
  ['FinOps session 1', 'm2', 'Session - 11 - FinOps Session 1.mp4', [
    ['FinOps_Training_Deck.pptx', 'Slides: FinOps fundamentals'],
    ['CapEx_OpEx_Training.pptx', 'Slides: CapEx and OpEx'],
    ['FinOps-Framework-Poster-March-2026-v3 (2).pdf', 'FinOps framework poster'],
  ]],
  ['FinOps session 2', 'm2', 'Session - 12 - FinOps Session 2.mp4', [
    ['FinOps_Operations_Deck_1.pptx', 'Slides: FinOps in practice, day-to-day operations'],
  ]],
  ['FinOps session 3: RFI and RFP', 'm2', 'Session - 13 - FinOps Session 3 _ RFI and RFP.mp4', [
    ['FinOps_Maturity_RFI_Enterprise.docx', 'FinOps maturity assessment: sample RFI'],
  ]],
  ['TBM and CMP tool onboarding', 'm2', 'TBM and CMP tool onboarding.mp4', []],
  ['Guest session by Ashish, part 1', 'm2', 'Session By Ashish - Session 1.mp4', []],
  ['Guest session by Ashish, part 2', 'm2', 'Session By Ashish - Session 2.mp4', []],
  ['FinOps roles, access and the Economize tool', 'm2', 'FinOps Roles Based Access Economise Tool- Summary.mp4', []],
  ['ITAM and ITFM in FinOps', 'm2', 'ITAM ITFM in FinOps.mp4', []],
  // Recordings with no subject in the file name (Teams meeting names). Named by date only: nobody has watched them yet.
  ['Class recording (5 Sep)', 'm2', 'CEAP - Batch 2 - Session 1-20260905_122808-Meeting Recording.mp4', []],
  ['Class recording (6 Sep)', 'm2', 'CEAP - Batch 2 - Session 1-20260906_121647-Meeting Recording.mp4', []],
  ['Class recording (12 Sep)', 'm2', 'CEAP - Batch 2 - Session 1-20260912_123549-Meeting Recording.mp4', []],
  ['Class recording (19 Sep)', 'm2', 'CEAP - Batch 2 - Session 1-20260919_125436-Meeting Recording.mp4', []],
  ['FinOps dashboards for each audience', 'm2', 'Combined Session - Dashboard Review-20260920_114948-Meeting Recording.mp4', [
    ['FinOps_Dashboard_Framework (1).pptx', 'Slides: FinOps dashboard framework'],
    ['FinOps-Dashboards.pptx', 'Slides: FinOps dashboards'],
    ['FinOps_Dashboard_Raw_Data.xlsx', 'Dashboard raw data'],
  ]],
  ['FinOps dashboards: production', 'm2', 'Combined Session - Dashboard Review-20260920_133012-Meeting Recording.mp4', []],
  ['Class recording (4 Oct)', 'm2', 'Batch 2-20261004_102311-Meeting Recording.mp4', []],
  ['Class recording (10 Oct)', 'm2', 'Batch 2-20261010_151416-Meeting Recording.mp4', []],
  ['Class recording (11 Oct)', 'm2', 'Batch 2-20261011_103236-Meeting Recording.mp4', []],
  ['FinOps in the organization', 'm2', 'FinOps Implementation in the Organization.mp4', [
    ['FinOps_Learn_and_Implement_Guide.docx', 'FinOps: learn and implement guide'],
  ]],
  ['AWS Cost and Usage Report (CUR) export', 'm2', 'FinOps - AWS Cur export configuration.mp4', [
    ['Multicloud_FinOps_Data_Ingestion_Architecture.docx', 'Multicloud FinOps data ingestion architecture'],
    ['multicloud_finops_ingestion_architecture.png', 'Multicloud ingestion architecture diagram'],
  ]],
  ['Cost Explorer and budget alerts', 'm2', 'FinOps - Cost Explorer and Budget Alerts.mp4', []],
  ['Planning a yearly FinOps budget', 'm2', 'FinOps Budget Planning - Yearly Budget.mp4', [
    ['FY2027 FinOps Budget Plan.xlsx', 'FY2027 FinOps budget plan'],
    ['FY2027 FinOps Budget Review.pptx', 'FY2027 FinOps budget review'],
  ]],

  // ---------- Month 4: design, defend, get hired (in class order)
  ['Interview preparation: building your resume', 'm4', 'Interview preparation - Resume Building session.mp4', []],
  ['Interview questions discussion', 'm4', 'Interview Questions Discussion.mp4', [
    ['FinOps_Interview_QA.docx', 'FinOps: interview questions and answers'],
  ]],
  ['Interview preparation (26 Sep)', 'm4', 'Interview Preparation - CEAP-20260926_144628-Meeting Recording.mp4', []],
  ['Interview preparation (27 Sep)', 'm4', 'Interview Preparation - CEAP-20260927_124720-Meeting Recording.mp4', []],
  ['Interview preparation and storytelling (24 Oct)', 'm4', 'Interview Preparation and Story Telling-20261024_104103-Meeting Recording.mp4', []],
  ['Interview preparation and storytelling (25 Oct)', 'm4', 'Interview Preparation and Story Telling-20261025_105541-Meeting Recording.mp4', []],
]

// Study files with no video of their own: one "Batch files" topic at the end of month 1 (the app's own convention).
export const BATCH_FILES = {
  month: 'm1',
  files: [
    ['Azure Project Host a Company Website.docx', 'Azure project: host a company website'],
    ['Azure_Simple_Workload_BRD.docx', 'Azure workload: business requirements document (sample)'],
    ['What is Zero Trust Architecture (ZTA).docx', 'What is Zero Trust architecture'],
    ['Cloud_Cost_Optimization_Playbook.docx', 'Cloud cost optimization playbook'],
    ['Email; FinOps - Achive Accountability - Taggin.docx', 'FinOps: accountability and tagging (sample email)'],
  ],
}

// Left out on purpose (the user decides at the plan gate):
//  - real client data: the 6 png-*.png dashboard screenshots, all (2).xlsx (Trusted Advisor export with an AWS account ID),
//    the July 2025 AWS cost report (.pptx) and the June Azure cost report (.pdf)
//  - FinOps_Solution_Proposal.pptx: marked CONFIDENTIAL and names a real company
//  - "Azure Well-Architected Review (WAR)1.docx": a second, slightly different copy of the WAR notes
//  - "...Dashboard Review-20260920_133012-Meeting Recording1.mp4": byte-identical copy of the recording above it
export const SKIP = [
  'png-08d250c1-f7b2-476a-847d-3ebf19b1484e.png',
  'png-3a74997e-53dd-4b53-9118-24dae75875b7.png',
  'png-426f2576-0aaa-40a6-b503-68c9b93a07c4.png',
  'png-52aa2a3b-0c62-4c2c-b4d3-a311087c140e.png',
  'png-96f89383-a0d4-459b-9c00-de7072adfcd2.png',
  'png-dcfce4d9-5db8-4b77-848d-83bf8ec29ee3.png',
  'all (2).xlsx',
  'Customer - July 2025 Cost Report - AWS (1).pptx',
  'CustomerName - June Azure Cost Report - 2025-07-25 (1).pdf',
  'FinOps_Solution_Proposal.pptx',
  'Azure Well-Architected Review (WAR)1.docx',
  'Combined Session - Dashboard Review-20260920_133012-Meeting Recording1.mp4',
]
