import { describe, expect, it } from 'vitest'
import { coverFor } from './recording-cover'

describe('coverFor', () => {
  it('names the subject from the title', () => {
    const label = (t: string) => coverFor(t)?.label ?? null
    expect(label('Amazon EC2 pricing and VPC basics')).toBe('EC2')
    expect(label('AWS IAM, then launching EC2 in your own network')).toBe('IAM')
    expect(label('Building a VPC, load balancer and auto scaling group')).toBe('VPC')
    expect(label('CloudWatch metrics and cost anomaly alerts')).toBe('FinOps')
    expect(label('The AWS and Azure journey, and creating your account')).toBe('Cloud basics')
    expect(label('Azure availability sets and availability zones')).toBe('Azure')
    expect(label('CEAP - BATCH 4')).toBeNull()
  })
})
