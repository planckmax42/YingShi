package com.example.helmetai.detection;

import com.example.helmetai.messaging.FrameDetectionTask;

public interface FrameInferenceConsumer {

    void consume(FrameDetectionTask task);
}
