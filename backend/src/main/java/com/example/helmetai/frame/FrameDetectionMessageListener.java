package com.example.helmetai.frame;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
class FrameDetectionMessageListener {

    private static final Logger logger = LoggerFactory.getLogger(FrameDetectionMessageListener.class);

    private final FrameInferenceConsumer frameInferenceConsumer;

    FrameDetectionMessageListener(FrameInferenceConsumer frameInferenceConsumer) {
        this.frameInferenceConsumer = frameInferenceConsumer;
    }

    @RabbitListener(queues = "${frame-pipeline.rabbit.queue:helmet.frame.detect}")
    void handle(FrameDetectionTask task) {
        logger.info("received frame detection task frameId={} cameraId={}", task.frameId(), task.cameraId());
        frameInferenceConsumer.consume(task);
    }
}
