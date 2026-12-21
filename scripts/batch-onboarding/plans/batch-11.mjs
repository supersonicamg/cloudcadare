// PLAN for app "Batch 11" = SharePoint folder CEAP-Batch1 (the folder number is NOT the app batch number; the user said "batch1 = batch11").
// Used on 2026-12-21. Copy this file as the starting point for the next batch: keep the shape, change the content.
// Topic = one video + the study files that belong with it. Titles come from the SharePoint file names.
export const BATCH_NAME = 'Batch 11'
export const SOURCE_FOLDER = 'finops/courses/CEAP/CEAP-Batch1' // inside the Documents library of the site Website-Content-FinOps
export const SITE = 'https://cloudcadretech.sharepoint.com/sites/Website-Content-FinOps'

// Month key -> the month (course section) TITLE in the app. Looked up by title, so no ids to copy.
export const MONTHS = {
  m1: 'Cloud basics: AWS, Azure and Linux',
  m2: 'FinOps and cloud costs',
  m4: 'Design, defend, get hired',
}

// [title shown to students, month, video file name | null, [[study file name, title shown], ...]]
export const TOPICS = [
  // ---------- Month 1: cloud basics, AWS and Azure
  ['Session 1: Cloud computing basics and EC2 basics', 'm1', 'Session 1 - Cloud Computing Basics and EC2 basics.mp4', [
    ['Session -1 - Cloud Computing Fundamentals and Overview of AWS.pptx', 'Slides: cloud computing fundamentals and an AWS overview'],
    ['Cloud_Computing_AWS_Azure_Lifecycle.pptx', 'Slides: cloud computing life cycle, AWS and Azure'],
    ['EC2.pptx', 'Slides: Amazon EC2'],
  ]],
  ['Session 2: Amazon EC2 hands-on', 'm1', 'Session 2 - EC2 Handson.mp4', [
    ['EC2 - 2 - in details.pptx', 'Slides: Amazon EC2 in detail'],
  ]],
  ['Session 3: EBS volumes, hands-on', 'm1', 'Session 3 - EBS Volume Hands on.mp4', [
    ['EBS.pptx', 'Slides: Amazon EBS'],
    ['attach an EBS volume to an instance.docx', 'Attach an EBS volume to an instance'],
    ['MountEBStoEC2.docx', 'Mount an EBS volume on EC2'],
  ]],
  ['Session 4: Azure fundamentals', 'm1', 'Session 4 - Azure Fundamentals - 1.mp4', [
    ['Azure_Fundamentals.pptx', 'Slides: Azure fundamentals'],
    ['Azure Fundamentals (AZURE).docx', 'Azure fundamentals notes'],
    ['Azure Fundamentals Interview Q&A.docx', 'Azure fundamentals: interview questions'],
  ]],
  ['Session 5: Azure virtual machines, hands-on', 'm1', 'Session  5 - Azure Virtual Machine - 2 - Hands-on 31 May 26.mp4', [
    ['Azure_Virtual_Machines_Learning_Guide.docx', 'Azure virtual machines: learning guide'],
    ['Azure Virtual Machine Interview Q&A.docx', 'Azure virtual machines: interview questions'],
  ]],
  ['Session 6: AWS auto scaling, part 1', 'm1', 'Session 6 - AWS Autoscalling 1.mp4', [
    ['Auto_Scalling[1].pptx', 'Slides: auto scaling'],
  ]],
  ['Session 7: AWS auto scaling, hands-on', 'm1', "Session 7 - AWS AutoScalling Hand's on.mp4", []],
  ['Session 8: AWS IAM', 'm1', 'Session 8 - AWS IAM.mp4', [
    ['IAM[1].pdf', 'Slides: IAM'],
    ['IAM_(2)[1].pptx', 'Slides: IAM, second deck'],
    ['IAM_AWS_Re_invent[1].pptx', 'Slides: IAM, AWS re:Invent'],
  ]],
  ['Session 9: Amazon S3, hands-on', 'm1', 'Session - 9 AWS S3 handon.mp4', [
    ['S3[1].pptx', 'Slides: Amazon S3'],
    ['S3_In_Detail[1].pdf', 'Slides: Amazon S3 in detail'],
    ['Amazon_S3_bucket_creation[1].docx', 'Creating an S3 bucket'],
    ['S3_Bucket_Policy[1].docx', 'S3 bucket policy'],
  ]],
  ['Session 10: S3 hands-on and static website hosting', 'm1', 'Session - 10 - AWS S3 Handon and EFS Static website hosting.mp4', [
    ['Hosting_a_Static_Website_with_Amazon_S3[1].docx', 'Hosting a static website on Amazon S3'],
  ]],
  ['Session 11: Amazon EFS, part 1', 'm1', 'Session 11 - EFS 1.mp4', [
    ['EFS[1].pdf', 'Slides: Amazon EFS'],
    ['EFS_In_Detail[1].pdf', 'Slides: Amazon EFS in detail'],
    ['Mount_Amazon_EFS_Drive_on_EC2_Ubuntu_Linux_using_NFS_Utils[1].pdf', 'Mount an EFS drive on Ubuntu EC2'],
  ]],
  ['Session 11: Amazon EFS, part 2', 'm1', 'Session 11 - EFS 2.mp4', []],
  ['Session 12: Amazon VPC', 'm1', 'Session 12 - VPC.mp4', [
    ['AWS_VPC[1].pptx', 'Slides: Amazon VPC'],
    ['AWS_VPC_In_Detail[1].pptx', 'Slides: Amazon VPC in detail'],
    ['Amazon_VPC_Networking_Components[1].docx', 'VPC networking components'],
    ['Creating_VPC_with_Public_and_Pirvate_Subnet[1].pdf', 'Creating a VPC with public and private subnets'],
    ['Subnetting[1].docx', 'Subnetting'],
    ['Subnetting_and_Networking_Notes[1].pdf', 'Subnetting and networking notes'],
    ['VPC_Notes[1].pdf', 'VPC notes'],
  ]],
  ['Amazon VPC and CloudWatch', 'm1', 'VPC and CloudWatch.mp4', []],
  ['Azure Well-Architected Framework', 'm1', 'Session - 16 - Azure well architected Framework.mp4', []],
  ['Azure platform architecture', 'm1', 'Session - 17 - Azure Platfrom Architect.mp4', []],
  ['Azure DNS and architecture patterns', 'm1', 'Session - 18 - Azure DNS and Architecture pattern discussion.mp4', []],
  ['Azure architecture and platform walkthrough', 'm1', 'Session - 19 - Azure Architecture and Platform explaination.mp4', []],

  // ---------- Month 2: FinOps and cloud costs (in class order)
  ['FinOps session 1', 'm2', 'Session - 12 - FinOps Session 1.mp4', []],
  ['FinOps session 2', 'm2', 'Session - 13 - FinOps Session 2.mp4', []],
  ['FinOps session 3: RFI and RFP', 'm2', 'Session - 14 - FinOps Session 3 - RFI RFP.mp4', []],
  ['TBM and CMP tool onboarding', 'm2', 'TBM and CMP tool onboarding.mp4', []],
  ['Guest session by Ashish, part 1', 'm2', 'Session By Ashish - Session 1.mp4', []],
  ['Guest session by Ashish, part 2', 'm2', 'Session By Ashish - Session 2.mp4', []],
  ['FinOps roles, access and the Economize tool', 'm2', 'FinOps Roles Based Access Economise Tool- Summary.mp4', []],
  ['ITAM and ITFM in FinOps', 'm2', 'ITAM ITFM in FinOps.mp4', []],
  ['Cost optimization levers for AWS', 'm2', 'Session - 15 - Cost optimization levers for AWS.mp4', []],
  ['FinOps dashboards: review', 'm2', 'Session - 20 - Combined Session - Dashboard Review.mp4', [
    ['FinOps_Dashboard_Framework (1).pptx', 'Slides: FinOps dashboard framework'],
    ['FinOps-Dashboards.pptx', 'Slides: FinOps dashboards'],
    ['FinOps_Dashboard_Raw_Data.xlsx', 'Dashboard raw data'],
  ]],
  ['FinOps dashboards: production', 'm2', 'Session - 21 - Combined Session - Prod Dashboard.mp4', []],
  ['AWS Cost and Usage Report (CUR) export', 'm2', 'FinOps - AWS Cur export configuration.mp4', [
    ['Multicloud_FinOps_Data_Ingestion_Architecture.docx', 'Multicloud FinOps data ingestion architecture'],
    ['multicloud_finops_ingestion_architecture.png', 'Multicloud ingestion architecture diagram'],
  ]],
  ['Cost Explorer and budget alerts', 'm2', 'FinOps - Cost Explorer and Budget Alerts.mp4', []],
  ['FinOps in the organization', 'm2', 'FinOps Implementation in the Organization.mp4', [
    ['FinOps_Learn_and_Implement_Guide.docx', 'FinOps: learn and implement guide'],
  ]],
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
    ['AWS_SNS_PPT[1].pdf', 'Slides: Amazon SNS'],
    ['Azure Virtual Network (VNet) Interview Q&A.docx', 'Azure virtual network: interview questions'],
  ],
}

// The same document twice (a PDF of the same deck exists), so only the PDF is added.
export const SKIP = ['AWS_SNS[1].pptx', 'EFS[1].pptx', 'EFS_In_Detail[1].pptx', 'IAM[1].pptx']
