output "primary_endpoint_address" {
  value = aws_elasticache_replication_group.redis.primary_endpoint_address
}

output "port" {
  value = aws_elasticache_replication_group.redis.port
}

output "auth_secret_arn" {
  value = aws_secretsmanager_secret.redis_auth.arn
}

output "auth_token" {
  value     = random_password.redis_auth.result
  sensitive = true
}
