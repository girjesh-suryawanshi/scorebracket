package com.tournamentos.seeding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

interface SeedingRepository extends JpaRepository<SeedingEntity, UUID> {
    List<SeedingEntity> findByCategoryIdOrderBySeedNumberAsc(UUID categoryId);

    void deleteByCategoryId(UUID categoryId);
}
