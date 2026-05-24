package com.example.helmetai.helmet;

import org.springframework.http.HttpStatus;

class HelmetDetectionException extends RuntimeException {

    private final HttpStatus status;

    HelmetDetectionException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    HttpStatus status() {
        return status;
    }
}
