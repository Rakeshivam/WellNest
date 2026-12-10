output "cluster_name" {
  value = aws_ecs_cluster.main.name
}

output "alb_dns_name" {
  value = aws_lb.public.dns_name
}

output "alb_arn" {
  value = aws_lb.public.arn
}

output "runtime_secrets_arn" {
  value = aws_secretsmanager_secret.runtime.arn
}
