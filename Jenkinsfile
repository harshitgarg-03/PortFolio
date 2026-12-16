pipeline {
    agent { label 'portfolio-linux' }

    options {
        disableConcurrentBuilds()
        timeout(time: 20, unit: 'MINUTES')
    }

    parameters {
        string(name: 'DEPLOY_HOST', defaultValue: '', description: 'EC2 public IPv4 from Terraform')
    }

    stages {
        stage('Build image') {
            steps {
                sh 'test -n "$DEPLOY_HOST"'
                script {
                    def revision = sh(script: 'git rev-parse --short=12 HEAD', returnStdout: true).trim()
                    env.PORTFOLIO_IMAGE = "docker.io/library/portfolio:${revision}-${env.BUILD_NUMBER}"
                }
                withCredentials([file(credentialsId: 'portfolio-vite-env', variable: 'VITE_ENV_FILE')]) {
                    sh '''
                        docker buildx build --platform linux/amd64 --load \
                          --no-cache-filter build --secret "id=vite_env,src=$VITE_ENV_FILE" \
                          -t "$PORTFOLIO_IMAGE" .
                    '''
                }
            }
        }

        stage('Smoke test') {
            steps {
                sh '''
                    container=$(docker run --rm -d "$PORTFOLIO_IMAGE")
                    trap 'docker stop "$container" >/dev/null 2>&1 || true' EXIT
                    for attempt in 1 2 3 4 5 6 7 8 9 10; do
                        if docker exec "$container" wget -q -O /dev/null http://127.0.0.1/healthz &&
                           docker exec "$container" wget -q -O /dev/null http://127.0.0.1/; then
                            exit 0
                        fi
                        sleep 1
                    done
                    docker logs "$container"
                    exit 1
                '''
            }
        }

        stage('Deploy to K3s') {
            steps {
                sshagent(credentials: ['portfolio-ec2-ssh']) {
                    sh 'bash deploy/deploy.sh "$PORTFOLIO_IMAGE"'
                }
            }
        }
    }
}
