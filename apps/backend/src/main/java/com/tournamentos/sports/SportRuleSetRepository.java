package com.tournamentos.sports;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface SportRuleSetRepository extends JpaRepository<SportRuleSetEntity, UUID> {
    List<SportRuleSetEntity> findAllByOrderByCodeAsc();

    Optional<SportRuleSetEntity> findByCode(String code);
}
