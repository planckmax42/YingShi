# Helmet AI Server

Spring Boot proxy for the YS7 helmet detection API.

## Run

```bash
export YS7_ACCESS_TOKEN="your_access_token"
export ALIYUN_OSS_ENDPOINT="https://oss-cn-hangzhou.aliyuncs.com"
export ALIYUN_OSS_ACCESS_KEY_ID="your_access_key_id"
export ALIYUN_OSS_ACCESS_KEY_SECRET="your_access_key_secret"
export ALIYUN_OSS_BUCKET="your_bucket"
mvn spring-boot:run
```

Default port: `8088`.

## Frame Queue Pipeline

The backend uses local RabbitMQ by default:

```text
host: 127.0.0.1
port: 5672
username: guest
password: guest
```

Accepted frames are staged on local disk first, then uploaded to Aliyun OSS by
the RabbitMQ consumer after detection succeeds:

```bash
export FRAME_STORAGE_PROVIDER=aliyun-oss
export FRAME_STAGING_DIR="pictures"
export ALIYUN_OSS_ENDPOINT="https://oss-cn-hangzhou.aliyuncs.com"
export ALIYUN_OSS_ACCESS_KEY_ID="your_access_key_id"
export ALIYUN_OSS_ACCESS_KEY_SECRET="your_access_key_secret"
export ALIYUN_OSS_BUCKET="your_bucket"
export ALIYUN_OSS_KEY_PREFIX="helmet-frames"
```

Upload a filtered frame to object storage:

```bash
curl -X POST http://127.0.0.1:8088/api/frames/upload \
  -F "cameraId=SITE_02_HQ" \
  -F "image=@/path/to/frame.jpg"
```

Then submit a detection task with the returned object metadata:

```bash
curl -X POST http://127.0.0.1:8088/api/frames \
  -H "Content-Type: application/json" \
  -d '{
    "frameId": "returned-frame-id",
    "cameraId": "SITE_02_HQ",
    "objectKey": "returned-object-key",
    "objectUri": "returned-object-uri",
    "reason": "motion_changed"
  }'
```

The API publishes a RabbitMQ task to `helmet.frame.detect`. The current consumer
reads the frame from the configured object storage, calls the YS7 API, and keeps
the stored object for later inspection. Replace `FrameInferenceConsumer` when
switching to local inference.

## Multipart Upload

```bash
curl -X POST http://127.0.0.1:8088/api/helmet/detect \
  -F "image=@/path/to/frame.jpg"
```

You can also pass a token per request:

```bash
curl -X POST http://127.0.0.1:8088/api/helmet/detect \
  -F "accessToken=your_access_token" \
  -F "image=@/path/to/frame.jpg"
```

## Base64 Upload

```bash
curl -X POST http://127.0.0.1:8088/api/helmet/detect/base64 \
  -H "Content-Type: application/json" \
  -d '{"imageBase64":"..."}'
```

## Response

The response keeps the raw YS7 payload and adds normalized fields:

```json
{
  "success": true,
  "hasViolation": true,
  "targetCount": 1,
  "detections": [
    {
      "id": 0,
      "helmetType": 2,
      "colorType": 0,
      "violation": true,
      "headRect": {
        "x": 0.24,
        "y": 0.10,
        "width": 0.40,
        "height": 0.67
      }
    }
  ],
  "raw": {}
}
```
