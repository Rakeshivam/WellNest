variable "aws_region" {
  type    = string
  default = "ap-south-1"

  validation {
    condition     = var.aws_region == "ap-south-1"
    error_message = "Wellnest infrastructure is locked to ap-south-1 for DPDP data residency."
  }
}

variable "vpc_cidr" {
  type    = string
  default = "10.50.0.0/16"
}

variable "documents_bucket_name" {
  type = string
}

variable "api_image" {
  type = string
}

variable "web_image" {
  type = string
}

variable "public_api_url" {
  type = string
}

variable "cors_origins" {
  type = string
}

variable "acm_certificate_arn" {
  type    = string
  default = null
}
