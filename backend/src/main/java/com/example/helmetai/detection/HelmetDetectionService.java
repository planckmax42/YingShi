package com.example.helmetai.detection;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

import com.fasterxml.jackson.databind.JsonNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;

@Service
public class HelmetDetectionService {

    private static final Logger logger = LoggerFactory.getLogger(HelmetDetectionService.class);
    private static final long MAX_IMAGE_BYTES = 2L * 1024L * 1024L;

    private final RestClient ys7RestClient;
    private final HelmetAiProperties properties;

    public HelmetDetectionService(RestClient ys7RestClient, HelmetAiProperties properties) {
        this.ys7RestClient = ys7RestClient;
        this.properties = properties;
    }

    public HelmetDetectionResponse detect(MultipartFile image, String requestAccessToken) {
        if (image == null || image.isEmpty()) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "图片不能为空");
        }
        if (image.getSize() > MAX_IMAGE_BYTES) {
            throw new HelmetDetectionException(HttpStatus.PAYLOAD_TOO_LARGE, "图片大小超过 2MB 限制");
        }
        try {
            String base64 = Base64.getEncoder().encodeToString(image.getBytes());
            return detectBase64(base64, requestAccessToken);
        } catch (HelmetDetectionException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "图片读取失败");
        }
    }

    public HelmetDetectionResponse detectBase64(String imageBase64, String requestAccessToken) {
        if (!StringUtils.hasText(imageBase64)) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "base64 图片不能为空");
        }

        String normalizedBase64 = stripDataUrlPrefix(imageBase64.trim());
        int decodedBytes = estimateDecodedBytes(normalizedBase64);
        if (decodedBytes > MAX_IMAGE_BYTES) {
            throw new HelmetDetectionException(HttpStatus.PAYLOAD_TOO_LARGE, "图片大小超过 2MB 限制");
        }

        String accessToken = resolveAccessToken(requestAccessToken);
        var form = new LinkedMultiValueMap<String, String>();
        form.add("accessToken", accessToken);
        form.add("dataType", "1");
        form.add("image", normalizedBase64);
        form.add("serviceType", "helmet");

        JsonNode raw = callYs7(form);
        return normalize(raw);
    }

    private JsonNode callYs7(LinkedMultiValueMap<String, String> form) {
        try {
            JsonNode response = ys7RestClient.post()
                    .uri(properties.endpoint())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(JsonNode.class);

            if (response == null) {
                throw new HelmetDetectionException(HttpStatus.BAD_GATEWAY, "萤石 AI 服务返回为空");
            }
            logger.info("YS7 helmet detection returned code={}", response.path("code").asText());
            return response;
        } catch (HelmetDetectionException ex) {
            throw ex;
        } catch (RestClientException ex) {
            throw new HelmetDetectionException(HttpStatus.BAD_GATEWAY, "调用萤石 AI 服务失败: " + ex.getMessage());
        }
    }

    private HelmetDetectionResponse normalize(JsonNode raw) {
        String code = raw.path("code").asText("");
        String msg = raw.path("msg").asText("");
        String requestId = raw.path("requestId").asText("");
        List<DetectionResult> detections = new ArrayList<>();

        JsonNode data = raw.path("data");
        if (data.isArray()) {
            for (JsonNode item : data) {
                JsonNode targets = item.path("target_list");
                if (!targets.isArray()) {
                    continue;
                }
                for (JsonNode target : targets) {
                    int helmetType = target.path("helmet_type").asInt(0);
                    detections.add(new DetectionResult(
                            target.path("ID").asInt(0),
                            helmetType,
                            target.path("color_type").asInt(0),
                            helmetType == 2,
                            rect(target.path("head_rect"))
                    ));
                }
            }
        }

        boolean hasViolation = detections.stream().anyMatch(DetectionResult::violation);
        return new HelmetDetectionResponse(
                code,
                msg,
                requestId,
                "200".equals(code),
                hasViolation,
                detections.size(),
                detections,
                raw
        );
    }

    private Rect rect(JsonNode node) {
        return new Rect(
                decimal(node.path("vmodel_x_f").asText("0")),
                decimal(node.path("vmodel_y_f").asText("0")),
                decimal(node.path("vmodel_w_f").asText("0")),
                decimal(node.path("vmodel_h_f").asText("0"))
        );
    }

    private BigDecimal decimal(String value) {
        try {
            return new BigDecimal(value);
        } catch (NumberFormatException ex) {
            return BigDecimal.ZERO;
        }
    }

    private String resolveAccessToken(String requestAccessToken) {
        if (StringUtils.hasText(requestAccessToken)) {
            return requestAccessToken.trim();
        }
        if (StringUtils.hasText(properties.accessToken())) {
            return properties.accessToken().trim();
        }
        throw new HelmetDetectionException(
                HttpStatus.BAD_REQUEST,
                "缺少 accessToken，请设置环境变量 YS7_ACCESS_TOKEN 或请求参数 accessToken"
        );
    }

    private String stripDataUrlPrefix(String imageBase64) {
        int commaIndex = imageBase64.indexOf(',');
        if (imageBase64.startsWith("data:") && commaIndex >= 0) {
            return imageBase64.substring(commaIndex + 1);
        }
        return imageBase64;
    }

    private int estimateDecodedBytes(String base64) {
        int padding = 0;
        if (base64.endsWith("==")) {
            padding = 2;
        } else if (base64.endsWith("=")) {
            padding = 1;
        }
        return (base64.length() * 3 / 4) - padding;
    }
}
