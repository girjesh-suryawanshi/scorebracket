package com.tournamentos.draws;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/draws")
@Tag(name = "Draws", description = "Tournament-wide printable draw sheets")
public class TournamentDrawPdfController {

    private final DrawService drawService;

    public TournamentDrawPdfController(DrawService drawService) {
        this.drawService = drawService;
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Download print-ready A4/A3 Draw PDF across entire tournament or single category")
    public ResponseEntity<byte[]> downloadTournamentDrawPdf(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @RequestParam(name = "categoryId", required = false) UUID categoryId,
            @RequestParam(name = "pageSize", defaultValue = "A4") String pageSize,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
        byte[] pdf = drawService.generateDrawPdf(orgId, tournamentId, categoryId, pageSize);
        String filename = categoryId != null ? "category_draw_" + pageSize.toLowerCase() + ".pdf"
                : "tournament_complete_draw_" + pageSize.toLowerCase() + ".pdf";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment().filename(filename).build());
        return ResponseEntity.ok().headers(headers).body(pdf);
    }
}
