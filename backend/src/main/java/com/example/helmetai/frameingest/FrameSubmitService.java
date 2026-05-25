package com.example.helmetai.frameingest;

import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.UUID;

import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import com.example.helmetai.config.FramePipelineProperties;
import com.example.helmetai.detection.HelmetDetectionException;
import com.example.helmetai.messaging.FrameDetectionTask;
import com.example.helmetai.storage.FrameStagingStorage;
import com.example.helmetai.storage.StoredFrame;

@Service
public class FrameSubmitService {

    private static final int MAX_IMAGE_BYTES = 2 * 1024 * 1024;

    private final FrameStagingStorage stagingStorage;
    private final RabbitTemplate rabbitTemplate;
    private final FramePipelineProperties properties;

    public FrameSubmitService(
            FrameStagingStorage stagingStorage,
            RabbitTemplate rabbitTemplate,
            FramePipelineProperties properties
    ) {
        this.stagingStorage = stagingStorage;
        this.rabbitTemplate = rabbitTemplate;
        this.properties = properties;
    }

    public FrameAcceptedResponse submit(FrameSubmitRequest request) {
        OffsetDateTime capturedAt = request.capturedAt() == null ? OffsetDateTime.now() : request.capturedAt();
        String frameId = UUID.randomUUID().toString();
        byte[] imageBytes = decodeImage(request.imageBase64());
        StoredFrame storedFrame = stagingStorage.save(frameId, request.cameraId(), capturedAt, imageBytes);

        FrameDetectionTask task = new FrameDetectionTask(
                frameId,
                request.cameraId(),
                capturedAt,
                storedFrame.objectKey(),
                storedFrame.objectUri(),
                StringUtils.hasText(request.reason()) ? request.reason().trim() : "motion_changed",
                request.accessToken()
        );

        try {
            var rabbit = properties.getRabbit();
            rabbitTemplate.convertAndSend(rabbit.getExchange(), rabbit.getRoutingKey(), task);
        } catch (AmqpException ex) {
            stagingStorage.deleteQuietly(storedFrame.objectKey());
            throw new HelmetDetectionException(HttpStatus.SERVICE_UNAVAILABLE, "抽帧任务入队失败，请检查 RabbitMQ");
        }

        return new FrameAcceptedResponse(
                frameId,
                request.cameraId(),
                storedFrame.objectKey(),
                storedFrame.objectUri(),
                properties.getRabbit().getQueue(),
                true
        );
    }

    private byte[] decodeImage(String imageBase64) {
        String normalized = stripDataUrlPrefix(imageBase64.trim());
        try {
            byte[] imageBytes = Base64.getDecoder().decode(normalized);
            if (imageBytes.length > MAX_IMAGE_BYTES) {
                throw new HelmetDetectionException(HttpStatus.PAYLOAD_TOO_LARGE, "抽帧图片大小超过 2MB 限制");
            }
            return imageBytes;
        } catch (IllegalArgumentException ex) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "抽帧图片 base64 数据错误");
        }
    }

    private String stripDataUrlPrefix(String imageBase64) {
        int commaIndex = imageBase64.indexOf(',');
        if (imageBase64.startsWith("data:") && commaIndex >= 0) {
            return imageBase64.substring(commaIndex + 1);
        }
        return imageBase64;
    }
}
