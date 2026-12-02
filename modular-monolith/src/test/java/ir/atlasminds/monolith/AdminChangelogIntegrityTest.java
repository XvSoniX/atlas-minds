package ir.atlasminds.monolith;

import java.nio.file.Files;
import java.nio.file.Path;
import liquibase.ChecksumVersion;
import liquibase.changelog.ChangeLogParameters;
import liquibase.changelog.ChangeSet;
import liquibase.changelog.DatabaseChangeLog;
import liquibase.parser.ChangeLogParserFactory;
import liquibase.resource.DirectoryResourceAccessor;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class AdminChangelogIntegrityTest {
    @Test
    void relocationPreservesContentButChangesLiquibaseIdentity() throws Exception {
        Path source = Path.of("src/test/resources/legacy/admin");
        Path destination = Path.of("src/main/resources");
        String master = "db/changelog/db.changelog-master.yaml";
        String change = "db/changelog/changes/001-create-admin-audit-logs.yaml";
        assertArrayEquals(Files.readAllBytes(source.resolve(master)), Files.readAllBytes(destination.resolve("admin-" + master)));
        assertArrayEquals(Files.readAllBytes(source.resolve(change)), Files.readAllBytes(destination.resolve("admin-" + change)));
        try (DirectoryResourceAccessor sourceResources = new DirectoryResourceAccessor(source);
             DirectoryResourceAccessor targetResources = new DirectoryResourceAccessor(destination)) {
            DatabaseChangeLog sourceLog = ChangeLogParserFactory.getInstance().getParser(master, sourceResources)
                    .parse(master, new ChangeLogParameters(), sourceResources);
            String relocatedMaster = "admin-" + master;
            DatabaseChangeLog targetLog = ChangeLogParserFactory.getInstance().getParser(relocatedMaster, targetResources)
                    .parse(relocatedMaster, new ChangeLogParameters(), targetResources);
            assertNull(sourceLog.getRawLogicalFilePath());
            assertNull(targetLog.getRawLogicalFilePath());
            assertEquals(1, sourceLog.getChangeSets().size());
            assertEquals(1, targetLog.getChangeSets().size());
            ChangeSet original = sourceLog.getChangeSets().getFirst();
            ChangeSet relocated = targetLog.getChangeSets().getFirst();
            assertEquals("001-create-admin-audit-logs", original.getId());
            assertEquals("atlasminds", original.getAuthor());
            assertEquals(original.getId(), relocated.getId());
            assertEquals(original.getAuthor(), relocated.getAuthor());
            assertEquals("db/changelog/changes/001-create-admin-audit-logs.yaml", original.getFilePath());
            assertEquals("admin-db/changelog/changes/001-create-admin-audit-logs.yaml", relocated.getFilePath());
            assertNotEquals(original.getFilePath(), relocated.getFilePath());
            assertEquals(original.generateCheckSum(ChecksumVersion.V9), relocated.generateCheckSum(ChecksumVersion.V9));
            original.clearCheckSum();
            relocated.clearCheckSum();
            assertEquals(original.generateCheckSum(ChecksumVersion.V8), relocated.generateCheckSum(ChecksumVersion.V8));
        }
    }
}
