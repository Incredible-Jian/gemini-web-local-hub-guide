# Gemini 网页版连接本机项目

在 Windows 上，用 Gemini 网页端的模型（如账号可选的 Neon）通过 [Gemini Local Master Hub](https://github.com/441777523/gemini-local-master-hub) 读取或编辑你授权的项目。模型请求由 Gemini 网页处理，本机 Hub 提供文件工具。这套接入不需要 Gemini API 密钥。

## 1. 启动 Hub

先安装 **Node.js 20+、Git for Windows 和 Tailscale**，并登录 Tailscale。用 PowerShell 执行，最后一条命令保持运行。

```powershell
git clone https://github.com/Incredible-Jian/gemini-web-local-hub-guide.git
cd gemini-web-local-hub-guide
npm.cmd ci --ignore-scripts
npm.cmd run setup -- init "D:\Projects\demo"
npm.cmd start
```

把示例路径换成一个实际存在的项目文件夹。管理台在 [127.0.0.1:28891](http://127.0.0.1:28891/)。启动后，在另一个终端运行：

```powershell
tailscale funnel --bg http://127.0.0.1:28890
```

如果 Tailscale 提示启用 Funnel，按页面指引完成。把命令返回的 HTTPS 地址加上 `/mcp`。Funnel 只指向 **28890**，管理台 **28891** 留在本机。

## 2. 关联 Gemini 网页

1. 在 [Gemini 网页](https://gemini.google.com/)打开 **设置 → Developer Mode → Choose an app → Create new**，填入上一步的 `https://…/mcp`，点 **Next**。
2. Hub 的审批页出现后，从本机管理台复制最新 PIN，点一次 **Approve Connection**，再回 Gemini 确认显示 **Connected**。
3. 保留你选的模型，在对话里输入 `@` 选择 Hub，试一句「列出已授权项目根目录的前 5 项，不修改文件」。在 Developer Mode 的 **Event log** 里可以核对工具调用。

自定义应用的资格由 Google 决定。能选到 Neon，仍需账号有自定义应用权限。 [Google 资格说明](https://support.google.com/gemini/answer/17209137) · [开发者模式说明](https://developers.google.com/connected-apps/mcp/dev-mode/usage)

## 自动注册失败怎么办

在 Gemini 的 **Additional settings** 里点 **Copy redirect URI**。回到仓库目录运行下面的命令，把示例文字替换成刚复制的地址：

```powershell
npm.cmd run setup -- google "粘贴复制的 Redirect URI"
notepad .hub-data\manual-credentials.txt
```

把文件里的 **Client ID** 和 **Client Secret** 分别填回 Gemini，再按正常流程用本机 PIN 审批。若审批页提示会话过期，关闭旧页，从 Gemini 重新发起，再用最新 PIN 审批一次。

网页端只开放配置中的项目目录、文件和 Git 查询工具，以及固定的 Git 空白检查和 JSON 格式检查。暂停公网入口时运行 `tailscale funnel --https=443 off`。本机生成的 `.hub-data/` 含凭据和运行状态，已加入 Git 忽略规则。

## 来源与许可

这是基于上游 **2.0.6** 的 Windows 接入指南和补丁。补丁增加项目工具清单、固定检查、OAuth 状态日志和预注册 OAuth 客户端支持。作者与版权信息见[上游项目](https://github.com/441777523/gemini-local-master-hub)，对应源代码见[上游固定提交](https://github.com/441777523/gemini-local-master-hub/tree/8db7d5784c204fdd309eea8994a0f0ec03107e1f)及本仓库的 [patches](patches/) 目录。源码按 [AGPL-3.0-only](LICENSE) 发布。
