# 自动发布与回滚

本项目使用 GitHub Actions 构建 Linux amd64 镜像，推送到私有 GHCR，由服务器通过受限 SSH 入口拉取不可变 digest。服务器不编译 Nuxt、不拉取源码、不接收本机数据库。

## 日常更新

```bash
git status
git add 具体修改的文件
git commit -m "说明这次修改"
git push origin main
```

`main` 的 push 自动触发 **Test and deploy**；Pull Request 仅运行测试。前台主站、后台和本项目分别发布，一个项目的提交不会重建另一个项目。构建失败不更新生产；发布后健康检查失败会恢复该应用原镜像。服务器有跨项目部署锁，避免同时迁移和切换容器。

本项目线上地址为 `https://39.108.232.28/lusion/`，容器内监听 3000，宿主机映射 127.0.0.1:5186。

## 回滚

在对应仓库打开 **Actions → Roll back previous application version → Run workflow**，选择 main，即恢复该应用在服务器上缓存的上一个成功版本。再次执行会在最近两个版本间切换，不代表逐级回退所有历史。

前台静态文件、服务端代码和宇航员场景资源封装在同一镜像，回滚会一并恢复。

## CI/CD 边界

- 仓库为私有，镜像使用 GHCR 默认私有权限。
- 本项目使用专用受限 SSH 密钥，只能调用固定组件的发布/回滚入口，无法执行任意命令、SFTP、端口转发或操作 Docker socket。
- GitHub Secrets：`DEPLOY_HOST`、`DEPLOY_PORT`、`DEPLOY_USER`、`DEPLOY_SSH_KEY`、`DEPLOY_KNOWN_HOSTS`。密钥不是 root 管理密钥；服务器主机密钥严格校验。
- 镜像上传和拉取使用该次工作流的临时 `GITHUB_TOKEN`；服务器临时 registry 登录配置在任务结束后清理，不保存长期 GitHub Token。
- 发布只允许固定 GHCR 仓库的 SHA-256 digest，检查 Linux amd64 与提交标识；生产 `.env`、数据库和上传目录不进入 Git 或构建镜像。
- 发布记录位于服务器 `/opt/portfolio/Ubuntu-部署套件/release-state/`；只清理本流水线记录的旧镜像，保留近期版本和回滚目标，不清理数据卷。
- Actions 引用固定完整提交 SHA。

## 服务器配置

共享运行配置和受限发布程序由后台仓库 `deploy/cicd/` 维护；本项目只持有自身构建和发布客户端。修改服务器发布程序不会自动覆盖 root 配置，应由管理员审查后安装。

生产运行目录是 `/opt/portfolio/Ubuntu-部署套件`。`.env` 中的 `FRONTEND_IMAGE`、`PLATFORM_IMAGE`、`LUSION_IMAGE` 分别记录当前版本，替代旧的共用 `RELEASE_TAG`。部署后无需手动编辑它们。

```bash
cd /opt/portfolio/Ubuntu-部署套件
docker compose ps
docker compose logs --tail=100 lusion
```
