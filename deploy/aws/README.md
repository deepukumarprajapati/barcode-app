# AWS deployment configuration

LabelForge uses four runtime environments:

| APP_ENV | Purpose | Indexing | Demo seed | APP_URL |
| --- | --- | --- | --- | --- |
| `dev` | Local laptop and local Docker | Off | Allowed | `http://localhost:3000` |
| `qa` | AWS test environment | Off | Allowed | HTTPS QA domain |
| `staging` | Pre-production rehearsal | Off | Off unless `ALLOW_SEED=true` | HTTPS staging domain |
| `production` | Live customers | On | Off | HTTPS production domain |

QA, staging, and production all run a production Next.js build (`NODE_ENV=production`). `APP_ENV` is what separates them.

## Recommended AWS layout

Use one AWS account, or one account per environment if you already split them.

- **Amazon ECR** for the Docker image
- **Amazon ECS on Fargate** for the app
- **Application Load Balancer** with an **ACM** HTTPS certificate
- **Amazon RDS for PostgreSQL**, one database per environment
- **Amazon EFS** mounted at `/var/lib/labelforge/uploads` so company logos survive task replacement
- **AWS Secrets Manager** for `DATABASE_URL`, `SESSION_SECRET`, email, Razorpay, and seller values
- **CloudWatch Logs** group `/ecs/labelforge-<env>`

Promote the same image from QA to staging to production. Set environment values at runtime. Do not bake secrets or `APP_URL` into the image.

## Secrets per environment

Create these secrets separately for `qa`, `staging`, and `production`:

```text
labelforge/<env>/DATABASE_URL
labelforge/<env>/SESSION_SECRET
labelforge/<env>/RESEND_API_KEY
labelforge/<env>/RAZORPAY_KEY_ID
labelforge/<env>/RAZORPAY_KEY_SECRET
labelforge/<env>/RAZORPAY_WEBHOOK_SECRET
labelforge/<env>/SELLER_GSTIN
labelforge/<env>/SELLER_ADDRESS
labelforge/<env>/SUPPORT_PHONE
labelforge/<env>/WHATSAPP_NUMBER
```

The task definition template is `deploy/aws/ecs-task-definition.json`. Replace `ACCOUNT_ID`, `AWS_REGION`, `APP_ENV`, `IMAGE_TAG`, `YOUR-DOMAIN`, and the EFS IDs before registering it.

`DATABASE_URL` and `SESSION_SECRET` must exist before the task can start. Add the other secrets when those values are ready. If a secret is not created yet, remove that name from the task definition `secrets` list so ECS can still start the service.

Until Razorpay, Resend, and seller GSTIN are set, the app still starts. Staging and production log a warning for each missing go-live value.

## Health check

Point the load balancer at:

```text
GET /api/health
```

A healthy task returns HTTP 200 and `{ "ok": true, "env": "qa" }` or the matching environment name.

## First deploy checklist

1. Create the RDS database and store `DATABASE_URL` in Secrets Manager.
2. Generate a unique `SESSION_SECRET` for that environment.
3. Set `APP_URL` to the public HTTPS address. QR codes, invites, and reset links use this value.
4. Build and push the image to ECR.
5. Run the ECS task. The container applies `prisma migrate deploy` on start.
6. Seed only QA, and only with non-default admin credentials.
7. Add Razorpay webhook URL `https://YOUR-DOMAIN/api/billing/webhook` after live keys exist.

Do not seed production. Change any shared admin or demo password before customers use the site.
