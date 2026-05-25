package com.example.helmetai.detection;

import org.springframework.http.HttpStatus;

public class HelmetDetectionException extends RuntimeException {

    private final HttpStatus status;

    public HelmetDetectionException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus status() {
        return status;
    }
}
