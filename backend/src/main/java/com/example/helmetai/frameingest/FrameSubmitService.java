package com.example.helmetai.frameingest;

import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.UUID;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import com.example.helmetai.config.FramePipelineProperties;
import com.example.helmetai.detection.HelmetDetectionException;
import com.example.helmetai.messaging.FrameDetectionTask;
import com.example.helmetai.storage.FrameObjectStorage;
import com.example.helmetai.storage.FrameStagingStorage;
import com.example.helmetai.storage.StoredFrame;

@Service
@RequiredArgsConstructor
public class FrameSubmitService {

    private static final Logger logger = LoggerFactory.getLogger(FrameSubmitService.class);
    private static final int MAX_IMAGE_BYTES = 2 * 1024 * 1024;
    private static final String STORAGE_OBJECT = "object";
    private static final String STORAGE_STAGING = "staging";

    private final FrameStagingStorage stagingStorage;
    private final FrameObjectStorage objectStorage;
    private final RabbitTemplate rabbitTemplate;
    private final FramePipelineProperties properties;

    public FrameUploadResponse upload(MultipartFile image, String cameraId, OffsetDateTime capturedAt) {
        if (!StringUtils.hasText(cameraId)) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "cameraId 不能为空");
        }
        byte[] imageBytes = readImage(image);
        OffsetDateTime resolvedCapturedAt = capturedAt == null ? OffsetDateTime.now() : capturedAt;
        String frameId = UUID.randomUUID().toString();
        StoredFrame storedFrame = objectStorage.save(frameId, cameraId, resolvedCapturedAt, imageBytes);
        logger.info(
                "frame uploaded frameId={} cameraId={} objectKey={} objectUri={}",
                frameId,
                cameraId,
                storedFrame.objectKey(),
                storedFrame.objectUri()
        );

        return new FrameUploadResponse(
                frameId,
                cameraId,
                storedFrame.objectKey(),
                storedFrame.objectUri()
        );
    }

    public FrameAcceptedResponse submit(FrameSubmitRequest request) {
        OffsetDateTime capturedAt = request.capturedAt() == null ? OffsetDateTime.now() : request.capturedAt();
        String frameId = StringUtils.hasText(request.frameId())
                ? request.frameId().trim()
                : UUID.randomUUID().toString();
        SubmittedFrame submittedFrame = resolveSubmittedFrame(frameId, request, capturedAt);

        FrameDetectionTask task = new FrameDetectionTask(
                frameId,
                request.cameraId(),
                capturedAt,
                submittedFrame.storedFrame().objectKey(),
                submittedFrame.storedFrame().objectUri(),
                submittedFrame.storage(),
                StringUtils.hasText(request.reason()) ? request.reason().trim() : "motion_changed",
                request.accessToken()
        );

        try {
            var rabbit = properties.getRabbit();
            rabbitTemplate.convertAndSend(rabbit.getExchange(), rabbit.getRoutingKey(), task);
            logger.info(
                    "frame queued frameId={} cameraId={} storage={} objectKey={} objectUri={} queue={}",
                    frameId,
                    request.cameraId(),
                    submittedFrame.storage(),
                    submittedFrame.storedFrame().objectKey(),
                    submittedFrame.storedFrame().objectUri(),
                    rabbit.getQueue()
            );
        } catch (AmqpException ex) {
            if (STORAGE_STAGING.equals(submittedFrame.storage())) {
                stagingStorage.deleteQuietly(submittedFrame.storedFrame().objectKey());
            }
            throw new HelmetDetectionException(HttpStatus.SERVICE_UNAVAILABLE, "抽帧任务入队失败，请检查 RabbitMQ");
        }

        return new FrameAcceptedResponse(
                frameId,
                request.cameraId(),
                submittedFrame.storedFrame().objectKey(),
                submittedFrame.storedFrame().objectUri(),
                properties.getRabbit().getQueue(),
                true
        );
    }

    private SubmittedFrame resolveSubmittedFrame(String frameId, FrameSubmitRequest request, OffsetDateTime capturedAt) {
        if (StringUtils.hasText(request.objectKey())) {
            String objectUri = StringUtils.hasText(request.objectUri()) ? request.objectUri().trim() : "";
            return new SubmittedFrame(new StoredFrame(request.objectKey().trim(), objectUri), STORAGE_OBJECT);
        }

        if (StringUtils.hasText(request.imageBase64())) {
            byte[] imageBytes = decodeImage(request.imageBase64());
            return new SubmittedFrame(
                    stagingStorage.save(frameId, request.cameraId(), capturedAt, imageBytes),
                    STORAGE_STAGING
            );
        }

        throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "缺少抽帧图片 objectKey 或 imageBase64");
    }

    private byte[] readImage(MultipartFile image) {
        if (image == null || image.isEmpty()) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "抽帧图片不能为空");
        }
        if (image.getSize() > MAX_IMAGE_BYTES) {
            throw new HelmetDetectionException(HttpStatus.PAYLOAD_TOO_LARGE, "抽帧图片大小超过 2MB 限制");
        }
        try {
            return image.getBytes();
        } catch (Exception ex) {
            throw new HelmetDetectionException(HttpStatus.BAD_REQUEST, "抽帧图片读取失败");
        }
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

    private record SubmittedFrame(
            StoredFrame storedFrame,
            String storage
    ) {
    }
}
