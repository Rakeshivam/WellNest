terraform {
  required_version = ">= 1.9.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.80"
    }
  }

  # Uncomment after bootstrapping the state S3 bucket & DynamoDB lock table in ap-south-1
  # backend "s3" {
  #   bucket         = "wellnest-tfstate-ap-south-1-dev"
  #   key            = "dev/terraform.tfstate"
  #   region         = "ap-south-1"
  #   dynamodb_table = "wellnest-tf-locks-dev"
  #   encrypt        = true
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "wellnest"
      Environment = "dev"
      ManagedBy   = "terraform"
      Residency   = "india-dpdp-2025"
    }
  }
}

locals {
  name_prefix = "wellnest-dev"
  common_tags = {
    Environment = "dev"
    Project     = "wellnest"
  }
}

module "kms" {
  source = "../../modules/kms"

  name_prefix             = local.name_prefix
  aws_region              = var.aws_region
  deletion_window_in_days = 7
  tags                    = local.common_tags
}

module "vpc" {
  source = "../../modules/vpc"

  name_prefix             = local.name_prefix
  aws_region              = var.aws_region
  vpc_cidr                = var.vpc_cidr
  single_nat_gateway      = true
  logs_kms_key_arn        = module.kms.logs_key_arn
  flow_log_retention_days = 14
  tags                    = local.common_tags
}

module "s3_documents" {
  source = "../../modules/s3_documents"

  bucket_name   = var.documents_bucket_name
  kms_key_arn   = module.kms.data_key_arn
  force_destroy = true
  tags          = local.common_tags
}

module "rds_postgres" {
  source = "../../modules/rds_postgres"

  name_prefix           = local.name_prefix
  subnet_ids            = module.vpc.isolated_db_subnet_ids
  security_group_ids    = [module.vpc.rds_security_group_id]
  kms_key_arn           = module.kms.data_key_arn
  instance_class        = "db.t4g.micro"
  allocated_storage_gb  = 20
  multi_az              = false
  backup_retention_days = 7
  deletion_protection   = false
  skip_final_snapshot   = true
  tags                  = local.common_tags
}

module "redis" {
  source = "../../modules/redis"

  name_prefix                = local.name_prefix
  subnet_ids                 = module.vpc.isolated_db_subnet_ids
  security_group_ids         = [module.vpc.redis_security_group_id]
  kms_key_arn                = module.kms.data_key_arn
  node_type                  = "cache.t4g.micro"
  num_cache_clusters         = 1
  automatic_failover_enabled = false
  tags                       = local.common_tags
}

module "ecs_fargate" {
  source = "../../modules/ecs_fargate"

  name_prefix            = local.name_prefix
  aws_region             = var.aws_region
  node_env               = "development"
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
  api_desired_count      = 1
  api_max_capacity       = 2
  worker_desired_count   = 1
  web_desired_count      = 1
  log_retention_days     = 14
  tags                   = local.common_tags
}
