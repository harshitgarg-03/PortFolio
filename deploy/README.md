# Deploy the portfolio with Docker, Kubernetes, Jenkins, Terraform, and AWS

The Vite build produces static files. Docker packages them with Nginx. Terraform creates one Ubuntu EC2 instance, and K3s runs Kubernetes on it. Jenkins runs on your own Linux machine, builds the image, tests it, and transfers it over SSH into K3s. Traefik routes public HTTP traffic to the portfolio.

```text
Git → Jenkins on Linux → Docker build and smoke test → SSH to EC2
                                                       │
Browser → EC2 port 80 → Traefik → Kubernetes Service → Nginx pod
```

## 1. Check your AWS plan and install local tools

In AWS Billing, check your plan, remaining credits, and expiry. AWS lists `t3.small` among the EC2 types eligible for the newer Free Tier. New eligible AWS customers receive $100 at signup and can earn up to another $100. The Free plan ends at six months or when the credits run out, whichever comes first. Standard charges can apply on a Paid plan for usage beyond the credit balance or for usage credits don't cover. Confirm the AMI and instance eligibility in your account before applying. [AWS Free Tier](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html) · [EC2 Free Tier eligibility](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html)

The configuration uses one `t3.small`, one 20 GiB gp3 disk, and one public IPv4 address. EC2 runtime, disk storage, public IPv4, and internet data transfer are the charges to check. AWS lists the standard public IPv4 price at $0.005 per hour before any applicable benefit. This setup uses the K3s Ingress running on the VM and transfers images directly, so there is no managed control plane, AWS load balancer, NAT gateway, or container registry to pay for. Set a budget alert and check AWS Billing during the lab. A budget alert is a notification. [AWS Pricing Calculator](https://calculator.aws/) · [VPC pricing](https://aws.amazon.com/vpc/pricing/) · [AWS Budgets setup](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

On your Linux machine, install Git, OpenSSH, curl, Docker Engine with Buildx, Terraform, and AWS CLI v2. Configure AWS CLI using an authorized identity or profile with EC2 networking and instance permissions plus `ssm:GetParameter` for the public Ubuntu AMI parameter. Use AWS account credentials only on this Terraform machine. Jenkins deploys using SSH. [Docker on Ubuntu](https://docs.docker.com/engine/install/ubuntu/) · [Terraform install](https://developer.hashicorp.com/terraform/install) · [AWS CLI install](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)

From the portfolio repository root:

```bash
aws sts get-caller-identity
docker buildx version
terraform version
ssh-keygen -t ed25519 -f "$HOME/.ssh/portfolio-ec2" -C "portfolio-deploy"
```

Keep the private key outside Git. Terraform reads the `.pub` file.

## 2. Build and test Docker locally

If you already use EmailJS, create a local `.env.production` with the same public configuration as your working site:

```dotenv
VITE_EMAIL_JS_SERVICE_ID=your_service_id
VITE_EMAIL_JS_TEMPLATE_ID=your_template_id
VITE_EMAIL_JS_PUBLIC_KEY=your_public_key
```

The three Vite settings are compiled into browser JavaScript. Put only the EmailJS public configuration in this file. The Docker build mounts it temporarily. If you leave the file empty, the portfolio will serve but the contact form needs configuration to send messages.

```bash
docker buildx build --platform linux/amd64 --load --no-cache-filter build \
  --secret id=vite_env,src=.env.production -t docker.io/library/portfolio:local .
docker run --rm -p 127.0.0.1:8081:80 docker.io/library/portfolio:local
```

From another terminal run `curl -f http://localhost:8081/healthz` and open [the local portfolio](http://localhost:8081). Stop the container with Ctrl+C. The build installs dependencies from the lockfile and copies the compiled site into the Nginx image.

## 3. Provision one AWS Linux server with Terraform

Copy the example settings. Set `ssh_cidr` to your Linux machine's public IPv4 followed by `/32`. Use the same outbound connection for your terminal and local Jenkins. The example uses Mumbai (`ap-south-1`), which you can change before the first deployment.

```bash
cp deploy/terraform/terraform.tfvars.example deploy/terraform/terraform.tfvars
nano deploy/terraform/terraform.tfvars

terraform -chdir=deploy/terraform fmt -check
terraform -chdir=deploy/terraform init
terraform -chdir=deploy/terraform validate
terraform -chdir=deploy/terraform plan -out=portfolio.tfplan
terraform -chdir=deploy/terraform apply portfolio.tfplan

export DEPLOY_HOST="$(terraform -chdir=deploy/terraform output -raw public_ip)"
terraform -chdir=deploy/terraform output -raw site_url
```

Review the plan before applying. Terraform creates a network, a public subnet and internet route, a security group, an SSH key pair, and one VM. Port 22 is limited to your address. Port 80 serves the website publicly. Terraform keeps local state in `deploy/terraform`; keep that state and its backups until you destroy the resources. AWS can assign a different public IP after a stop/start. Update the Jenkins parameter and verified host key if it changes.

## 4. Install K3s on Ubuntu

In the EC2 console, select the instance and open **Actions → Monitor and troubleshoot → Get system log**. Wait for first boot to finish. Find the SSH host key fingerprints in the cloud-init log. Compare the ED25519 fingerprint with the output below before trusting the scanned key. [EC2 SSH fingerprint verification](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html#connection-prereqs-fingerprint)

```bash
host_key_file="$(mktemp)"
ssh-keyscan -t ed25519 "$DEPLOY_HOST" > "$host_key_file"
ssh-keygen -lf "$host_key_file"
# Run the following commands only after the fingerprint matches the EC2 system log.
mkdir -p -m 700 "$HOME/.ssh"
cat "$host_key_file" >> "$HOME/.ssh/known_hosts"
chmod 600 "$HOME/.ssh/known_hosts"
ssh -o StrictHostKeyChecking=yes -i "$HOME/.ssh/portfolio-ec2" "ubuntu@$DEPLOY_HOST"
```

Run these commands on EC2:

```bash
sudo cloud-init status --wait
curl -fsSL https://get.k3s.io -o /tmp/install-k3s.sh
sudo sh /tmp/install-k3s.sh
sudo k3s kubectl wait --for=condition=Ready node --all --timeout=180s
sudo k3s kubectl -n kube-system rollout status deployment/traefik --timeout=180s
exit
```

K3s installs the Kubernetes control plane and containerd on the VM. Its packaged Traefik and ServiceLB serve the Ingress on port 80. The AWS security group leaves the Kubernetes API port closed to the internet. [K3s quick start](https://docs.k3s.io/quick-start) · [K3s networking services](https://docs.k3s.io/networking/networking-services)

## 5. Deploy once from Linux

From the repository root on your local machine, add your key to an SSH agent and deploy the image you built in step 2:

```bash
eval "$(ssh-agent -s)"
ssh-add "$HOME/.ssh/portfolio-ec2"
bash deploy/deploy.sh docker.io/library/portfolio:local
curl -f "http://$DEPLOY_HOST/"
```

The script imports the image into the remote containerd, applies the manifest with that exact image tag, waits for Kubernetes to finish the rollout, and checks health through the public Ingress. The manifest creates a namespace, Deployment, internal Service, and Ingress. Open the Terraform `site_url` to verify the page. This walkthrough serves HTTP for the lab. Configure your domain and TLS before using it to collect real contact submissions.

## 6. Automate with Jenkins on the same Linux machine

Install Jenkins LTS and its supported Java version using the official instructions. Configure its systemd override with `sudo systemctl edit jenkins` to keep its UI local:

```ini
[Service]
Environment="JENKINS_LISTEN_ADDRESS=127.0.0.1"
```

For a dedicated lab machine with a system Docker Engine, grant the Jenkins service user Docker access, install the verified host key, and restart Jenkins:

```bash
sudo usermod -aG docker jenkins
sudo install -d -m 700 -o jenkins -g jenkins /var/lib/jenkins/.ssh
sudo install -m 600 -o jenkins -g jenkins "$host_key_file" /var/lib/jenkins/.ssh/known_hosts
sudo systemctl restart jenkins
sudo -u jenkins docker version
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
```

Docker access gives the service account administrative control of the Linux machine. The SSH credential can administer the lab EC2 VM. Keep Jenkins private and run this pipeline only from a trusted branch you control. [Jenkins Linux install](https://www.jenkins.io/doc/book/installing/linux/) · [Jenkins systemd settings](https://www.jenkins.io/doc/book/system-administration/systemd-services/) · [Docker group permissions](https://docs.docker.com/engine/install/linux-postinstall/)

1. Open [Jenkins](http://localhost:8080), finish setup, and install the suggested plugins plus **SSH Agent**. Add the label `portfolio-linux` to the built-in node for this single-machine lab.
2. In **Manage Jenkins → Credentials**, add an **SSH Username with private key** credential with ID `portfolio-ec2-ssh`, username `ubuntu`, and the private key from step 1. Add a **Secret file** with ID `portfolio-vite-env` using the `.env.production` from step 2. If you are skipping EmailJS, upload a text file containing just a comment.
3. Commit the deployment files and push them to your portfolio repository. Create a **Pipeline** job. Set **Definition** to **Pipeline script from SCM**, select Git, enter your portfolio repository URL and your trusted branch, then set **Script Path** to `Jenkinsfile`. Select an SCM credential if your portfolio repository is private.
4. The first **Build Now** registers the parameter and may stop at the empty host check. Run **Build with Parameters** with `DEPLOY_HOST` set to the Terraform public IPv4. Jenkins builds an image tagged with the commit and build number, runs a container smoke test, and deploys the tested image.

[Jenkins Pipeline](https://www.jenkins.io/doc/book/pipeline/jenkinsfile/) · [Jenkins SSH Agent plugin](https://plugins.jenkins.io/ssh-agent/)

## 7. Troubleshoot, roll back, or delete the lab

```bash
ssh -i "$HOME/.ssh/portfolio-ec2" "ubuntu@$DEPLOY_HOST"
sudo k3s kubectl -n portfolio get pods,service,ingress
sudo k3s kubectl -n portfolio describe deployment portfolio
sudo k3s kubectl -n portfolio logs deployment/portfolio
sudo k3s ctr images list
```

A missing local image produces `ErrImageNeverPull`. Rerun the deployment so it imports the exact tag into this node. If SSH times out after your internet IP changes, update `ssh_cidr` and reapply Terraform. If you need to roll back while the previous revision and its image are available:

```bash
sudo k3s kubectl -n portfolio rollout undo deployment/portfolio
sudo k3s kubectl -n portfolio rollout status deployment/portfolio --timeout=180s
```

When finished, exit SSH, disable the Jenkins job, and destroy the lab from the Terraform machine. Review the destruction plan before approving:

```bash
terraform -chdir=deploy/terraform destroy
```

Verify in the AWS console that the instance is terminated and its root EBS volume is gone. Stopping the instance leaves the disk provisioned and can leave storage charges on a Paid plan.
