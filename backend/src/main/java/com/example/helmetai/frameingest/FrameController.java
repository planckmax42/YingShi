package com.example.helmetai.frameingest;

import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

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
}
