terraform {
  required_version = ">= 1.9.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.80"
    }
  }

  # Uncomment after bootstrapping the prod state S3 bucket & DynamoDB lock table
  # backend "s3" {
  #   bucket         = "wellnest-tfstate-ap-south-1-prod"
  #   key            = "prod/terraform.tfstate"
  #   region         = "ap-south-1"
  #   dynamodb_table = "wellnest-tf-locks-prod"
  #   encrypt        = true
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "wellnest"
      Environment = "prod"
      ManagedBy   = "terraform"
      Residency   = "india-dpdp-2025"
    }
  }
}

locals {
  name_prefix = "wellnest-prod"
  common_tags = {
    Environment = "prod"
    Project     = "wellnest"
    Compliance  = "DPDP-2025"
  }
}

module "kms" {
  source = "../../modules/kms"

  name_prefix             = local.name_prefix
  aws_region              = var.aws_region
  deletion_window_in_days = 30
  tags                    = local.common_tags
}

module "vpc" {
  source = "../../modules/vpc"

  name_prefix             = local.name_prefix
  aws_region              = var.aws_region
  vpc_cidr                = var.vpc_cidr
  single_nat_gateway      = false
  logs_kms_key_arn        = module.kms.logs_key_arn
  flow_log_retention_days = 90
  tags                    = local.common_tags
}

module "s3_documents" {
  source = "../../modules/s3_documents"

  bucket_name   = var.documents_bucket_name
  kms_key_arn   = module.kms.data_key_arn
  force_destroy = false
  tags          = local.common_tags
}

module "rds_postgres" {
  source = "../../modules/rds_postgres"

  name_prefix              = local.name_prefix
  subnet_ids               = module.vpc.isolated_db_subnet_ids
  security_group_ids       = [module.vpc.rds_security_group_id]
  kms_key_arn              = module.kms.data_key_arn
  instance_class           = "db.m6g.large"
  allocated_storage_gb     = 100
  max_allocated_storage_gb = 500
  multi_az                 = true
  backup_retention_days    = 35
  deletion_protection      = true
  skip_final_snapshot      = false
  tags                     = local.common_tags
}

module "redis" {
  source = "../../modules/redis"

  name_prefix                = local.name_prefix
  subnet_ids                 = module.vpc.isolated_db_subnet_ids
  security_group_ids         = [module.vpc.redis_security_group_id]
  kms_key_arn                = module.kms.data_key_arn
  node_type                  = "cache.r7g.medium"
  num_cache_clusters         = 2
  automatic_failover_enabled = true
  tags                       = local.common_tags
}

module "ecs_fargate" {
  source = "../../modules/ecs_fargate"

  name_prefix            = local.name_prefix
  aws_region             = var.aws_region
  node_env               = "production"
  vpc_id                 = module.vpc.vpc_id
  public_subnet_ids      = module.vpc.public_subnet_ids
  private_app_subnet_ids = module.vpc.private_app_subnet_ids
  alb_security_group_id  = module.vpc.alb_security_group_id
  ecs_security_group_id  = module.vpc.ecs_security_group_id
  data_kms_key_arn       = module.kms.data_key_arn
  logs_kms_key_arn       = module.kms.logs_key_arn
  s3_bucket_id           = module.s3_documents.bucket_id
  s3_bucket_arn          = module.s3_documents.bucket_arn
  db_address             = module.rds_postgres.address
  db_name                = module.rds_postgres.db_name
  rds_master_secret_arn  = module.rds_postgres.master_user_secret_arn
  redis_endpoint         = module.redis.primary_endpoint_address
  redis_auth_secret_arn  = module.redis.auth_secret_arn
  api_image              = var.api_image
  web_image              = var.web_image
  public_api_url         = var.public_api_url
  cors_origins           = var.cors_origins
  acm_certificate_arn    = var.acm_certificate_arn
  api_cpu                = 1024
  api_memory             = 2048
  api_desired_count      = 2
  api_max_capacity       = 8
  worker_desired_count   = 2
  web_desired_count      = 2
  log_retention_days     = 365
  tags                   = local.common_tags
}

resource "aws_wafv2_web_acl" "alb" {
  name        = "${local.name_prefix}-alb-waf"
  description = "Managed OWASP and SQLi protection for Wellnest clinical gateway"
  scope       = "REGIONAL"

  default_action {
    allow {}
  }

  rule {
    name     = "aws-common-rules"
    priority = 1

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesCommonRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "${local.name_prefix}-common-rules"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "aws-sqli-rules"
    priority = 2

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesSQLiRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "${local.name_prefix}-sqli-rules"
      sampled_requests_enabled   = true
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "${local.name_prefix}-alb-waf"
    sampled_requests_enabled   = true
  }

  tags = local.common_tags
}

resource "aws_wafv2_web_acl_association" "alb" {
  resource_arn = module.ecs_fargate.alb_arn
  web_acl_arn  = aws_wafv2_web_acl.alb.arn
}
