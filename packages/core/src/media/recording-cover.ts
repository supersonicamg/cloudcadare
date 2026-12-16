// The picture on a class-recording card: the subject in big letters on that subject's colour, read from the topic's title.
// Video frames are not used: they show the people in the call and whatever else was on the screen.

export interface Cover { label: string; tone: 'aws' | 'azure' | 'terraform' | 'finops' | 'linux' | 'career'; logo: 'aws' | 'azure' | 'terraform' | 'finops' | null }

const aws = (label: string): Cover => ({ label, tone: 'aws', logo: 'aws' })

// First match wins, so the narrower subjects come first.
const RULES: Array<[RegExp, Cover]> = [
  [/interview|getting hired|\bcareer\b/i, { label: 'Interview', tone: 'career', logo: null }],
  [/finops|budget|savings|rightsizing|\bcost|wasted|payment options|discount/i, { label: 'FinOps', tone: 'finops', logo: 'finops' }],
  [/terraform/i, { label: 'Terraform', tone: 'terraform', logo: 'terraform' }],
  [/cloudformation/i, aws('CloudFormation')],
  [/cloudwatch/i, aws('CloudWatch')],
  [/linux|\bvi editor\b/i, { label: 'Linux', tone: 'linux', logo: null }],
  [/\bazure\b(?!.*\baws\b)(?!.*journey)/i, { label: 'Azure', tone: 'azure', logo: 'azure' }],
  [/cloud computing|journey/i, aws('Cloud basics')],
  [/\biam\b/i, aws('IAM')],
  [/\bebs\b/i, aws('EBS')],
  [/\befs\b/i, aws('EFS')],
  [/\bs3\b/i, aws('S3')],
  [/\bvpc\b.*(pricing|ec2)|\bec2\b.*pricing/i, aws('EC2')],
  [/\bvpc\b/i, aws('VPC')],
  [/load balanc|auto ?scaling/i, aws('Scaling')],
  [/\bec2\b/i, aws('EC2')],
  [/servers? on a schedule|automat/i, aws('Automation')],
]

/** null when the title names no subject we know: the card then stays the plain date card. */
export const coverFor = (title: string): Cover | null => RULES.find(([re]) => re.test(title))?.[1] ?? null
