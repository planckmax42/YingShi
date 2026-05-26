package com.example.helmetai.frameingest;

import jakarta.validation.Valid;
import java.time.OffsetDateTime;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/frames")
@CrossOrigin(origins = {"http://127.0.0.1:5173", "http://localhost:5173", "http://127.0.0.1:5174", "http://localhost:5174"})
public class FrameController {

    private final FrameSubmitService frameSubmitService;

    public FrameController(FrameSubmitService frameSubmitService) {
        this.frameSubmitService = frameSubmitService;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public FrameAcceptedResponse submit(@Valid @RequestBody FrameSubmitRequest request) {
        return frameSubmitService.submit(request);
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public FrameUploadResponse upload(
            @RequestPart("image") MultipartFile image,
            @RequestParam String cameraId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
            OffsetDateTime capturedAt
    ) {
        return frameSubmitService.upload(image, cameraId, capturedAt);
    }
}
