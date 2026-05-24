# Helmet AI Server

Spring Boot proxy for the YS7 helmet detection API.

## Run

```bash
export YS7_ACCESS_TOKEN="your_access_token"
mvn spring-boot:run
```

Default port: `8088`.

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
