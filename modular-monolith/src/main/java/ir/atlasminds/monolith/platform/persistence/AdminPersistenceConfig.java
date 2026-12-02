package ir.atlasminds.monolith.platform.persistence;

import com.zaxxer.hikari.HikariDataSource;
import jakarta.persistence.EntityManagerFactory;
import java.util.Map;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.jdbc.autoconfigure.DataSourceProperties;
import org.springframework.boot.jpa.EntityManagerFactoryBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.orm.jpa.LocalContainerEntityManagerFactoryBean;
import org.springframework.transaction.PlatformTransactionManager;

@Configuration
@EnableJpaRepositories(basePackages = "ir.atlasminds.monolith.modules.admin.persistence.repository",
        entityManagerFactoryRef = "adminEntityManagerFactory", transactionManagerRef = "adminTransactionManager")
public class AdminPersistenceConfig {
    @Bean
    @ConfigurationProperties("app.datasource.admin")
    DataSourceProperties adminDataSourceProperties() {
        return new DataSourceProperties();
    }

    @Bean
    @ConfigurationProperties("app.datasource.admin.hikari")
    HikariDataSource adminDataSource(@Qualifier("adminDataSourceProperties") DataSourceProperties properties) {
        return properties.initializeDataSourceBuilder().type(HikariDataSource.class).build();
    }

    @Bean
    LocalContainerEntityManagerFactoryBean adminEntityManagerFactory(EntityManagerFactoryBuilder builder,
            @Qualifier("adminDataSource") DataSource dataSource,
            @Value("${app.admin-schema:public}") String schema,
            @Value("${spring.jpa.hibernate.ddl-auto:validate}") String ddlAuto) {
        return builder.dataSource(dataSource).packages("ir.atlasminds.monolith.modules.admin.persistence.entity")
                .persistenceUnit("admin").properties(Map.of("hibernate.default_schema", schema,
                        "hibernate.hbm2ddl.auto", ddlAuto, "hibernate.jdbc.time_zone", "UTC")).build();
    }

    @Bean
    PlatformTransactionManager adminTransactionManager(@Qualifier("adminEntityManagerFactory") EntityManagerFactory factory) {
        return new JpaTransactionManager(factory);
    }
}
