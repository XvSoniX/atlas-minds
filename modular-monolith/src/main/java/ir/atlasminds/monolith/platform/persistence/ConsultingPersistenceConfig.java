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
@EnableJpaRepositories(basePackages = "ir.atlasminds.monolith.modules.consulting.persistence.repository",
        entityManagerFactoryRef = "consultingEntityManagerFactory", transactionManagerRef = "consultingTransactionManager")
public class ConsultingPersistenceConfig {
    @Bean
    @ConfigurationProperties("app.datasource.consulting")
    DataSourceProperties consultingDataSourceProperties() {
        return new DataSourceProperties();
    }

    @Bean
    @ConfigurationProperties("app.datasource.consulting.hikari")
    HikariDataSource consultingDataSource(@Qualifier("consultingDataSourceProperties") DataSourceProperties properties) {
        return properties.initializeDataSourceBuilder().type(HikariDataSource.class).build();
    }

    @Bean
    LocalContainerEntityManagerFactoryBean consultingEntityManagerFactory(EntityManagerFactoryBuilder builder,
            @Qualifier("consultingDataSource") DataSource dataSource,
            @Value("${app.consulting-schema:public}") String schema,
            @Value("${spring.jpa.hibernate.ddl-auto:validate}") String ddlAuto) {
        return builder.dataSource(dataSource).packages("ir.atlasminds.monolith.modules.consulting.persistence.entity")
                .persistenceUnit("consulting").properties(Map.of("hibernate.default_schema", schema,
                        "hibernate.hbm2ddl.auto", ddlAuto, "hibernate.jdbc.time_zone", "UTC")).build();
    }

    @Bean
    PlatformTransactionManager consultingTransactionManager(@Qualifier("consultingEntityManagerFactory") EntityManagerFactory factory) {
        return new JpaTransactionManager(factory);
    }
}
