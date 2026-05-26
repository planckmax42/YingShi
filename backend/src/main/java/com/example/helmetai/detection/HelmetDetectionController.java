package com.example.helmetai.detection;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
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
@RequestMapping("/api/helmet")
@RequiredArgsConstructor
@CrossOrigin(originPatterns = {"http://127.0.0.1:*", "http://localhost:*"})
public class HelmetDetectionController {

    private final HelmetDetectionService helmetDetectionService;

    @PostMapping(value = "/detect", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public HelmetDetectionResponse detectByFile(
            @RequestPart("image") MultipartFile image,
            @RequestParam(required = false) String accessToken
    ) {
        return helmetDetectionService.detect(image, accessToken);
    }

    @PostMapping(value = "/detect/base64", consumes = MediaType.APPLICATION_JSON_VALUE)
    public HelmetDetectionResponse detectByBase64(@Valid @RequestBody Base64DetectionRequest request) {
        return helmetDetectionService.detectBase64(request.imageBase64(), request.accessToken());
    }
}
