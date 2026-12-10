variable "name_prefix" {
  description = "Resource naming prefix, e.g. wellnest-prod"
  type        = string
}

variable "aws_region" {
  description = "Target AWS region (locked to ap-south-1 for DPDP residency)"
  type        = string
  default     = "ap-south-1"
}

variable "deletion_window_in_days" {
  description = "Waiting period in days before KMS CMK destruction"
  type        = number
  default     = 30
}

variable "tags" {
  description = "Common resource tags"
  type        = map(string)
  default     = {}
}
