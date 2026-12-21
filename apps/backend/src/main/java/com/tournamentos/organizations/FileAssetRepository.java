package com.tournamentos.organizations;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

interface FileAssetRepository extends JpaRepository<FileAssetEntity, UUID> {
}
