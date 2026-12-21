package com.tournamentos.permissions;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;
import java.util.UUID;

@Service
public class PermissionService {

    private final RoleRepository roleRepository;

    PermissionService(RoleRepository roleRepository) {
        this.roleRepository = roleRepository;
    }

    public record RoleSummary(UUID id, String code, String name) {
    }

    @Transactional(readOnly = true)
    public RoleSummary getSystemRole(String roleCode) {
        RoleEntity role = roleRepository.findByCodeAndOrganizationIdIsNull(roleCode)
                .orElseThrow(() -> new IllegalStateException("System role not found: " + roleCode));
        return new RoleSummary(role.getId(), role.getCode(), role.getName());
    }

    @Transactional(readOnly = true)
    public RoleSummary getRoleById(UUID roleId) {
        RoleEntity role = roleRepository.findById(roleId)
                .orElseThrow(() -> new IllegalStateException("Role not found: " + roleId));
        return new RoleSummary(role.getId(), role.getCode(), role.getName());
    }

    @Transactional(readOnly = true)
    public Set<String> getPermissionsForRole(UUID roleId) {
        return Set.copyOf(roleRepository.findPermissionCodesByRoleId(roleId));
    }
}
