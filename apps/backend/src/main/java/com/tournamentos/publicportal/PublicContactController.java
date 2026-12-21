package com.tournamentos.publicportal;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/contact")
@Tag(name = "Public Contact", description = "Rate-limited public contact workflow")
public class PublicContactController {

    private final ContactInquiryService service;

    public PublicContactController(ContactInquiryService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Submit a public contact inquiry")
    public ContactResponseDto submitInquiry(
            @Valid @RequestBody ContactRequestDto request,
            HttpServletRequest servletRequest
    ) {
        String forwarded = servletRequest.getHeader("X-Forwarded-For");
        String ip = (forwarded != null && !forwarded.isBlank())
                ? forwarded.split(",")[0].trim()
                : servletRequest.getRemoteAddr();
        return service.submit(request, ip);
    }
}
