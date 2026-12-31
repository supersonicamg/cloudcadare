// PLAN for app "Batch 10" = SharePoint folder CEAP-Batch10 (here the folder number IS the app batch number).
// Written 2026-12-31. Topic = one video + the study files that belong with it. Titles come from the SharePoint file names,
// except the one Teams recording with no subject: a few frames showed it is interview preparation.
export const BATCH_NAME = 'Batch 10'
export const SOURCE_FOLDER = 'finops/courses/CEAP/CEAP-Batch10' // inside the Documents library of the site Website-Content-FinOps
export const SITE = 'https://cloudcadretech.sharepoint.com/sites/Website-Content-FinOps'

// Month key -> the month (course section) TITLE in the app. Looked up by title, so no ids to copy.
export const MONTHS = {
  m1: 'Cloud basics: AWS, Azure and Linux',
  m2: 'FinOps and cloud costs',
  m3: 'Automate and ship',
  m4: 'Design, defend, get hired',
}

// [title shown to students, month, video file name | null, [[study file name, title shown], ...]]
export const TOPICS = [
  // ---------- Month 1: cloud basics and AWS
  ['Session 1: Cloud computing basics', 'm1', 'Session - 1 - Cloud Computing Basics.mp4', [
    ['Session -1 - Cloud Computing Fundamentals and Overview of AWS.pptx', 'Slides: cloud computing fundamentals and an AWS overview'],
  ]],
  ['Session 2: Cloud deployment models, service models and lifecycle', 'm1', 'Session - 2 - Cloud Computing Deployment Models, Service Models and Lifecycle.mp4', []],
  ['Session 2: Creating an AWS account', 'm1', 'Session - 2 - AWS Account Creation.mp4', [
    ['Creating AWS Free Tier Account.pdf', 'Creating an AWS free tier account'],
  ]],
  ['Session 4: EC2 backup and restore', 'm1', 'Session - 4 - EC2 backup and restore.mp4', [
    ['EC2.pptx', 'Slides: Amazon EC2'],
    ['EC2 - 2 - in details.pptx', 'Slides: Amazon EC2 in detail'],
  ]],
  ['Session 5: EC2 payment options', 'm1', 'Session 5 - AWS EC2 Payment Options.mp4', [
    ['Compute Saving plan.xlsx', 'Compute Savings Plan: worked example'],
  ]],
  ['Session 6: Elastic IP and EBS', 'm1', 'Session - 6 - AWS EIP and EBS.mp4', [
    ['EBS.pptx', 'Slides: Amazon EBS'],
    ['attach an EBS volume to an instance.docx', 'Attach an EBS volume to an instance'],
    ['MountEBStoEC2.docx', 'Mount an EBS volume on EC2'],
    ['Computer Storage Devices Types and Uses.pdf', 'Computer storage devices: types and uses'],
  ]],
  ['Session 7: EBS backup and restore', 'm1', 'Session - 7 - AWS EBS Backup and Restore.mp4', []],
  ['Session 8: AWS auto scaling', 'm1', 'Session - 8 AWS Autoscalling.mp4', [
    ['Autoscalling.pdf', 'Slides: auto scaling'],
    ['LoadBalancing.pdf', 'Load balancing in cloud computing'],
  ]],
  ['Session 9: AWS auto scaling, part 2', 'm1', 'Session 9 - Autoscalling - 2.mp4', []],
  ['Session 10: Auto scaling basics', 'm1', 'Session 10 - AutoScalling basics.mp4', []],
  ['Session 11: Auto scaling and launch templates', 'm1', 'Session 11 - AutoScalling, Launch Template configuration.mp4', []],
  ['Session 12: Amazon S3', 'm1', 'Session - 12 - AWS S3 - Simple Storage Service.mp4', [
    ['S3.pptx', 'Slides: Amazon S3'],
    ['S3 In Detail.pdf', 'Slides: Amazon S3 in detail'],
    ['AWS Storage service.pdf', 'Slides: AWS storage services (EBS, S3, EFS)'],
    ['Amazon S3 bucket creation.pdf', 'Creating an S3 bucket'],
    ['S3 Bucket Policy.pdf', 'S3 bucket policy'],
    ['Hosting a Static Website with Amazon S3 (2).pdf', 'Hosting a static website on Amazon S3'],
  ]],
  ['Session 13: S3 versioning', 'm1', 'Session - 13 - AWS S3 verioning.mp4', []],
  ['Session 14: Amazon RDS introduction', 'm1', 'Session - 14 RDS Introduction.mp4', [
    ['RDS_New_Use.pdf', 'Slides: Amazon RDS'],
    ['AWS RDS.pdf', 'Slides: Amazon RDS deep dive'],
    ['Amazon RDS Notes.pdf', 'Amazon RDS notes'],
  ]],
  ['Session 15: Amazon RDS, hands-on', 'm1', 'Session - 15 - RDS Handson.mp4', [
    ['RDS Cloudformation.pdf', 'Launching RDS with CloudFormation'],
  ]],
  ['Session 16: Amazon VPC, part 1', 'm1', 'Session 16 - AWS VPC - Session 1.mp4', [
    ['AWS VPC In Detail.pdf', 'Slides: Amazon VPC in detail'],
    ['VPC-1.pdf', 'Slides: an introduction to VPC'],
    ['Amazon VPC Networking Components.pdf', 'VPC networking components'],
    ['VPC Notes.pdf', 'VPC notes'],
    ['Subnetting.pdf', 'Subnetting'],
    ['Subnetting and Networking Notes.pdf', 'Subnetting and networking notes'],
  ]],
  ['Amazon VPC, part 2', 'm1', 'AWS VPC Session - 2.mp4', [
    ['Creating VPC with Public and Pirvate Subnet.pdf', 'Creating a VPC with public and private subnets'],
    ['AWS VPC.pdf', 'VPC project walkthrough'],
  ]],
  ['Session 17: AWS IAM', 'm1', 'Session - 17 - IAM Session 1.mp4', [
    ['IAM Detailed.pdf', 'Slides: IAM in detail'],
  ]],
  ['Session 18: IAM roles', 'm1', 'Session - 18 -IAM Session 2 - IAM Roles.mp4', [
    ['IAM.pdf', 'Slides: IAM, AWS re:Invent'],
  ]],
  ['Session 19: AWS Security Hub', 'm1', 'Session - 19 - AWS Security Hub.mp4', [
    ['AWS Security Hub.pptx', 'Slides: AWS Security Hub'],
  ]],
  ['Amazon CloudWatch, part 1', 'm1', 'Cloudwatch session 1.mp4', []],
  ['Amazon CloudWatch, part 2', 'm1', 'AWS CloudWatch Session 2.mp4', []],
  ['Amazon CloudWatch, part 3: custom metrics and the agent', 'm1', 'CloudWatch Custom Metric - Agent Installation - Session 3.mp4', []],
  ['AWS Trusted Advisor', 'm1', 'AWS Trusted Advisor.mp4', [
    ['Trusted Advisor.pptx', 'Slides: AWS Trusted Advisor'],
  ]],

  // ---------- Month 2: FinOps and cloud costs
  ['Session 20: The FinOps job, explained', 'm2', 'Session - 20 - FinOps Job Explaination.mp4', []],
  ['Job description and the FinOps Framework', 'm2', 'Job Discription and FinOps Framework discussion.mp4', []],
  ['FinOps basics, automation and maturity', 'm2', 'FinOps Basics and FinOps automation - FinOps Maturity.mp4', []],
  ['FinOps automation', 'm2', 'FinOps Automation.mp4', []],
  ['FinOps cost optimization for SAP', 'm2', 'FinOps SAP cost optimization.mp4', []],

  // ---------- Month 3: automate and ship
  ['Session 22: AWS CloudFormation', 'm3', 'Session - 22 - AWS Cloudformation.mp4', []],
  ['AWS CloudFormation, part 2', 'm3', 'CloudFormation session 2.mp4', []],
  ['Terraform session 1', 'm3', 'Terraform Session 1.mp4', [
    ['Terraform.pptx', 'Slides: Terraform'],
    ['Terraform Guide.docx', 'Terraform guide'],
  ]],

  // ---------- Month 4: design, defend, get hired
  ['Initial HR interview questions and answers', 'm4', 'Initial HR interview questions and answers.mp4', []],
  ['Creating your Naukri profile', 'm4', 'Naukari Profile Creation.mp4', []],
  ['Interview preparation (9 Aug)', 'm4', 'CloudEdufy Elite Architect Program (CEAP)-20260809_161843-Meeting Recording.mp4', []],
]

// Every study file has a topic, so no "Batch files" topic is made.
export const BATCH_FILES = { month: 'm1', files: [] }

// Left out on purpose.
export const SKIP = [
  // real company data
  'Trusted Advisor.xlsx', // Trusted Advisor export of a live AWS account
  'RDSSnapshot.txt', 'RDSSnapshot1.txt', 'RDSSnapshot3.txt', // another company's backup scripts, with its names and AWS account ID
  // not study material, or cannot be shown on screen
  'bg-masthead.jpg', // the CloudCadre logo banner
  'CBS.txt', // empty
  'EC2.txt', // a scratch CloudFormation template (.txt)
  'EC2 purchase options.txt', // scratch class notes (.txt)
  // the same document twice: only one copy is added
  'Amazon RDS.docx', 'Amazon S3 bucket creation.docx', 'Amazon VPC Networking Components.docx',
  'AWS RDS - Copy.pptx', 'AWS RDS.pptx', 'RDS_New.pptx',
  'AWS Storage service (1).pdf', 'AWS Storage service.pptx',
  'AWS VPC In Detail.pptx', 'AWS VPC.pptx',
  'Computer Storage Devices Types and Uses.docx', 'Creating VPC with Public and Pirvate Subnet.docx',
  'Hosting a Static Website with Amazon S3.docx', 'LoadBalancing.docx', 'S3 Bucket Policy.docx',
  'Subnetting.docx', 'Subnetting and Networking Notes.docx',
  'IAM (2).pptx', 'IAM.pptx', 'IAM AWS Re invent.pdf', 'IAM AWS Re invent.pptx',
]
