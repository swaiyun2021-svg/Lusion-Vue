# Linux 部署

公开路径 `/lusion/`，服务器 loopback 5186，新独立 Compose 项目 `lusion`。共用 `portfolio_default` 网络读取总后台，不开放新公网端口，不更改旧站的 Compose 服务。上线前备份 Nginx 配置。

本机/CI 构建：

```sh
npm ci
npm test
npm run typecheck
NUXT_APP_BASE_URL=/lusion/ npm run build
tar -czf /tmp/lusion-output.tar.gz -C .output .
```

产物上传到服务器 `/opt/portfolio/Lusion-Vue/releases/<release>/` 解压，将 `current` 软链接指向该版本。将此目录的 compose.yaml 放置在 `/opt/portfolio/Lusion-Vue/`，在同目录 `.env` 中指定 `LUSION_RUNTIME_IMAGE` 为已测试、固定的 Node 24 镜像（现部署复用现有 Nuxt 容器镜像的固定 SHA，命令与挂载路径已覆盖）。不要将管理员凭据写入新前台。

```sh
docker compose up -d --force-recreate --no-deps lusion
curl --fail http://127.0.0.1:5186/lusion/
```

Nginx TLS server 中加入：

```nginx
location = /lusion { return 308 /lusion/; }
location /lusion/ { proxy_pass http://127.0.0.1:5186; }
```

`nginx -t` 通过后 reload，不去掉 `/lusion/` 前缀；Nuxt 自己消费 baseURL。

回退：将 current 指向上一个 releases 目录，重新创建 lusion 容器，再验证健康。首次部署失败则停止新服务并恢复备份的 Nginx 配置。不要执行原作品集的 down。

暂未创建新 GitHub 仓库/自动 Actions 流程。此项目有可复用构建及运行配置；新站代码更新目前通过本机构建产物部署。日常作品内容更新直接后台发布，不需部署代码。
