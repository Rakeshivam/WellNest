output "alb_dns_name" {
  value = module.ecs_fargate.alb_dns_name
}

output "rds_endpoint" {
  value = module.rds_postgres.endpoint
}

output "s3_bucket_id" {
  value = module.s3_documents.bucket_id
}

output "ecs_cluster_name" {
  value = module.ecs_fargate.cluster_name
}

output "waf_acl_arn" {
  value = aws_wafv2_web_acl.alb.arn
}
