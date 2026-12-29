package com.tournamentos.categories;

import com.tournamentos.shared.AuthenticatedPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/tournaments/{tournamentId}/categories")
@Tag(name = "Categories", description = "Badminton competition categories and rule snapshots")
public class CategoryController {

    private final CategoryService categoryService;

    public CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping
    @Operation(summary = "List categories for a tournament")
    public List<CategoryService.CategoryDto> listCategories(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return categoryService.listForTournament(orgId, tournamentId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a competition category")
    public CategoryService.CategoryDto createCategory(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @Valid @RequestBody CategoryService.CreateCategoryRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return categoryService.create(orgId, tournamentId, principal.userId(), request);
    }

    @PatchMapping("/{categoryId}")
    @Operation(summary = "Update a competition category")
    public CategoryService.CategoryDto updateCategory(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @Valid @RequestBody CategoryService.CreateCategoryRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return categoryService.update(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @PatchMapping("/{categoryId}/rules")
    @Operation(summary = "Update category-specific BWF/club scoring rules")
    public CategoryService.CategoryDto updateCategoryRules(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @Valid @RequestBody CategoryService.UpdateRuleRequest request,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return categoryService.updateRules(orgId, tournamentId, categoryId, principal.userId(), request);
    }

    @GetMapping("/{categoryId}/impact")
    @Operation(summary = "Check whether a category has linked registrations, draws, matches, or results")
    public CategoryService.CategoryImpactDto categoryImpact(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requireTenantMembership(principal, orgId);
        return categoryService.getImpact(orgId, tournamentId, categoryId);
    }

    @PostMapping("/{categoryId}/deactivate")
    @Operation(summary = "Archive / deactivate a category safely without losing historical records")
    public CategoryService.CategoryDto deactivateCategory(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        return categoryService.deactivate(orgId, tournamentId, categoryId, principal.userId());
    }

    @DeleteMapping("/{categoryId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a competition category")
    public void deleteCategory(
            @PathVariable UUID orgId,
            @PathVariable UUID tournamentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal AuthenticatedPrincipal principal
    ) {
        requirePermission(principal, orgId, "tournament.manage");
        categoryService.delete(orgId, tournamentId, categoryId, principal.userId());
    }

    private void requireTenantMembership(AuthenticatedPrincipal principal, UUID orgId) {
        if (principal == null || (!principal.platformAdmin() && !orgId.equals(principal.activeOrganizationId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied for organization.");
        }
    }

    private void requirePermission(AuthenticatedPrincipal principal, UUID orgId, String permission) {
        requireTenantMembership(principal, orgId);
        if (!principal.hasPermission(permission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing permission: " + permission);
        }
    }
}
