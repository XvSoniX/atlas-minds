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
@EnableJpaRepositories(basePackages = "ir.atlasminds.monolith.modules.user.persistence.repository",
        entityManagerFactoryRef = "userEntityManagerFactory", transactionManagerRef = "userTransactionManager")
public class UserPersistenceConfig {
    @Bean
    @ConfigurationProperties("app.datasource.user")
    DataSourceProperties userDataSourceProperties() {
        return new DataSourceProperties();
    }

    @Bean
    @ConfigurationProperties("app.datasource.user.hikari")
    HikariDataSource userDataSource(@Qualifier("userDataSourceProperties") DataSourceProperties properties) {
        return properties.initializeDataSourceBuilder().type(HikariDataSource.class).build();
    }

    @Bean
    LocalContainerEntityManagerFactoryBean userEntityManagerFactory(EntityManagerFactoryBuilder builder,
            @Qualifier("userDataSource") DataSource dataSource,
            @Value("${app.user-schema:public}") String schema,
            @Value("${spring.jpa.hibernate.ddl-auto:validate}") String ddlAuto) {
        return builder.dataSource(dataSource).packages("ir.atlasminds.monolith.modules.user.persistence.entity")
                .persistenceUnit("user")
                .properties(Map.of("hibernate.default_schema", schema, "hibernate.hbm2ddl.auto", ddlAuto,
                        "hibernate.jdbc.time_zone", "UTC"))
                .build();
    }

    @Bean
    PlatformTransactionManager userTransactionManager(@Qualifier("userEntityManagerFactory") EntityManagerFactory factory) {
        return new JpaTransactionManager(factory);
    }
}
