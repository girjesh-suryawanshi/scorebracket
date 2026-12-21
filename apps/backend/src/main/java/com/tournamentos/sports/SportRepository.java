package com.tournamentos.sports;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

interface SportRepository extends JpaRepository<SportEntity, UUID> {
    List<SportEntity> findAllByEnabledTrueOrderByNameAsc();
}
