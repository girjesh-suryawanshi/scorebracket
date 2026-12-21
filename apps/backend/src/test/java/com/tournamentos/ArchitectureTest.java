package com.tournamentos;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import jakarta.persistence.Entity;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.web.bind.annotation.RestController;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.fields;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

class ArchitectureTest {

    private static final JavaClasses PRODUCTION_CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.tournamentos");

    @Test
    void verifySpringModulithBoundaries() {
        ApplicationModules.of(Application.class).verify();
    }

    @Test
    void controllersMustNotDependOnJpaEntitiesDirectly() {
        noClasses().that().areAnnotatedWith(RestController.class)
                .should().dependOnClassesThat().areAnnotatedWith(Entity.class)
                .check(PRODUCTION_CLASSES);
    }

    @Test
    void controllersMustNotReturnEntities() {
        methods().that().areDeclaredInClassesThat().areAnnotatedWith(RestController.class)
                .should().notHaveRawReturnType(
                        com.tngtech.archunit.base.DescribedPredicate.describe(
                                "JPA @Entity",
                                clazz -> clazz.isAnnotatedWith(Entity.class)
                        )
                )
                .check(PRODUCTION_CLASSES);
    }

    @Test
    void disallowFieldInjection() {
        fields().should().notBeAnnotatedWith(Autowired.class)
                .check(PRODUCTION_CLASSES);
    }
}
