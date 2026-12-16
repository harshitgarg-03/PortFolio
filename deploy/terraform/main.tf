terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "ssh_cidr" {
  description = "Public IPv4 address of the Jenkins machine and operator, as a /32."
  type        = string

  validation {
    condition     = can(cidrnetmask(var.ssh_cidr)) && endswith(var.ssh_cidr, "/32")
    error_message = "Enter one public IPv4 address with a /32 suffix."
  }
}

variable "ssh_public_key_path" {
  type    = string
  default = "~/.ssh/portfolio-ec2.pub"
}

data "aws_ssm_parameter" "ubuntu" {
  name = "/aws/service/canonical/ubuntu/server/noble/stable/current/amd64/hvm/ebs-gp3/ami-id"
}

resource "aws_vpc" "portfolio" {
  cidr_block = "10.80.0.0/16"
  tags       = { Name = "portfolio" }
}

resource "aws_subnet" "public" {
  vpc_id     = aws_vpc.portfolio.id
  cidr_block = "10.80.1.0/24"
  tags       = { Name = "portfolio-public" }
}

resource "aws_internet_gateway" "portfolio" {
  vpc_id = aws_vpc.portfolio.id
  tags   = { Name = "portfolio" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.portfolio.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.portfolio.id
  }

  tags = { Name = "portfolio-public" }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

resource "aws_security_group" "portfolio" {
  name   = "portfolio"
  vpc_id = aws_vpc.portfolio.id

  ingress {
    description = "SSH from the operator and Jenkins public IP"
    protocol    = "tcp"
    from_port   = 22
    to_port     = 22
    cidr_blocks = [var.ssh_cidr]
  }

  ingress {
    description = "Portfolio HTTP"
    protocol    = "tcp"
    from_port   = 80
    to_port     = 80
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Linux updates and K3s system images"
    protocol    = "-1"
    from_port   = 0
    to_port     = 0
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_key_pair" "portfolio" {
  key_name_prefix = "portfolio-"
  public_key      = file(pathexpand(var.ssh_public_key_path))
}

resource "aws_instance" "portfolio" {
  ami                         = nonsensitive(data.aws_ssm_parameter.ubuntu.value)
  instance_type               = "t3.small"
  subnet_id                   = aws_subnet.public.id
  associate_public_ip_address = true
  vpc_security_group_ids      = [aws_security_group.portfolio.id]
  key_name                    = aws_key_pair.portfolio.key_name

  credit_specification {
    cpu_credits = "standard"
  }

  root_block_device {
    volume_type           = "gp3"
    volume_size           = 20
    encrypted             = true
    delete_on_termination = true
  }

  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  # A new AMI should not replace the live VM during an unrelated network change.
  lifecycle {
    ignore_changes = [ami]
  }

  depends_on = [aws_route_table_association.public]
  tags       = { Name = "portfolio-k3s" }
}

output "public_ip" {
  value = aws_instance.portfolio.public_ip
}

output "site_url" {
  value = "http://${aws_instance.portfolio.public_ip}"
}
