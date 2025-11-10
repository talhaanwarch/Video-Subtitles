# Cloudflare Tunnel Configuration Guide

This guide explains how to configure Cloudflare Tunnel (cloudflared) to handle large file uploads (>100MB) and ensure proper routing.

## Problem: 413 Content Too Large Error

Cloudflare Tunnel has a default maximum request body size limit of **100MB**. Even when proxy is disabled (grey cloud), the tunnel itself enforces this limit, causing 413 errors for larger uploads.

## Solution: Configure Tunnel with Increased Body Size Limit

### Option 1: Command Line (Temporary)

If you're running cloudflared manually, add the `--max-request-body-size` flag:

```bash
cloudflared tunnel run --max-request-body-size 300MB
```

### Option 2: Configuration File (Recommended)

Create or edit your Cloudflare Tunnel configuration file (typically `~/.cloudflared/config.yml` or `/etc/cloudflared/config.yml`):

```yaml
tunnel: <your-tunnel-id>
credentials-file: /path/to/credentials.json

ingress:
  # Health endpoint - public access (no proxy needed)
  - hostname: api.autovidify.com
    path: /health
    service: http://localhost:4000
    originRequest:
      noHappyEyeballs: true
      maxRequestBodySize: 314572800  # 300MB in bytes

  # Video upload endpoint - proxy disabled (grey cloud)
  - hostname: api.autovidify.com
    path: /api/video/upload
    service: http://localhost:4000
    originRequest:
      noHappyEyeballs: true
      maxRequestBodySize: 314572800  # 300MB in bytes

  # All other API routes
  - hostname: api.autovidify.com
    path: /api/*
    service: http://localhost:4000
    originRequest:
      noHappyEyeballs: true
      maxRequestBodySize: 314572800  # 300MB in bytes

  # Catch-all rule (must be last)
  - service: http_status:404
```

### Option 3: Using Cloudflare Dashboard (Named Tunnels)

If you're using Cloudflare's dashboard to manage your tunnel:

1. Go to **Zero Trust** → **Networks** → **Tunnels**
2. Select your tunnel
3. Click **Configure** → **Public Hostname**
4. For each ingress rule, click **Edit** and add:
   - **Origin Request** → **Max Request Body Size**: `314572800` (300MB in bytes)

### Key Configuration Values

- **300MB = 314,572,800 bytes** (recommended for video uploads up to 250MB)
- **500MB = 524,288,000 bytes** (if you need even larger uploads)
- **1GB = 1,073,741,824 bytes** (maximum recommended)

## Health Endpoint Access Issue

### Problem
When proxy is disabled (grey cloud), the health endpoint may not be accessible publicly.

### Solution

1. **Ensure the ingress rule exists**: The health endpoint needs its own ingress rule in the tunnel configuration (see Option 2 above).

2. **Verify tunnel is running**: Check that cloudflared is running and connected:
   ```bash
   cloudflared tunnel info
   ```

3. **Check DNS**: Ensure your domain `api.autovidify.com` points to the tunnel:
   - Go to Cloudflare Dashboard → DNS
   - Verify there's a CNAME record: `api` → `<your-tunnel-id>.cfargotunnel.com`

4. **Test locally first**: Before testing publicly, verify the endpoint works locally:
   ```bash
   curl http://localhost:4000/health
   ```

5. **Test through tunnel**: Test the public endpoint:
   ```bash
   curl https://api.autovidify.com/health
   ```

## Complete Example Configuration

Here's a complete example for a tunnel serving `api.autovidify.com`:

```yaml
tunnel: <your-tunnel-id>
credentials-file: /home/user/.cloudflared/<tunnel-id>.json

ingress:
  # Health check - public, no auth needed
  - hostname: api.autovidify.com
    path: /health
    service: http://localhost:4000
    originRequest:
      noHappyEyeballs: true
      maxRequestBodySize: 314572800

  # Video upload - proxy disabled, large body size
  - hostname: api.autovidify.com
    path: /api/video/upload
    service: http://localhost:4000
    originRequest:
      noHappyEyeballs: true
      maxRequestBodySize: 314572800
      connectTimeout: 30s
      tcpKeepAlive: 30s

  # All other API routes
  - hostname: api.autovidify.com
    path: /api/*
    service: http://localhost:4000
    originRequest:
      noHappyEyeballs: true
      maxRequestBodySize: 314572800

  # Catch-all (must be last)
  - service: http_status:404
```

## Verification Steps

1. **Restart the tunnel** after making configuration changes:
   ```bash
   # If running as systemd service
   sudo systemctl restart cloudflared
   
   # Or if running manually
   cloudflared tunnel run
   ```

2. **Test health endpoint**:
   ```bash
   curl https://api.autovidify.com/health
   ```
   Should return: `{"status":"ok","timestamp":"...","uptime":...,"environment":"production"}`

3. **Test large file upload** (use a file > 100MB):
   ```bash
   curl -X POST https://api.autovidify.com/api/video/upload \
     -H "Authorization: Bearer <token>" \
     -F "video=@large_video.mp4" \
     -F "title=Test Video"
   ```

## Troubleshooting

### Still Getting 413 Errors

1. **Verify configuration is loaded**: Check tunnel logs for configuration errors
2. **Check actual file size**: Ensure file is within the configured limit
3. **Verify ingress rule order**: More specific paths must come before catch-all
4. **Check Express server limits**: Ensure Express body parser and multer limits are sufficient (see `backend/server.ts`)

### Health Endpoint Still Not Accessible

1. **Check tunnel status**: `cloudflared tunnel info`
2. **Verify DNS**: Ensure CNAME record exists and is proxied correctly
3. **Check firewall**: Ensure port 4000 is accessible from cloudflared
4. **Review tunnel logs**: `journalctl -u cloudflared` or check cloudflared output

### Proxy vs No Proxy (Grey Cloud)

- **Orange Cloud (Proxied)**: Traffic goes through Cloudflare's edge network (DDoS protection, caching, etc.)
- **Grey Cloud (DNS Only)**: Direct connection to your origin, but tunnel still handles routing

For large file uploads, **grey cloud is recommended** to avoid Cloudflare's 100MB free tier limit, but you still need to configure the tunnel's `maxRequestBodySize`.

## Additional Resources

- [Cloudflare Tunnel Documentation](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/)
- [Ingress Rules Configuration](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/configuration/ingress/)
- [Origin Request Settings](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/configuration/ingress/origin-request/)

