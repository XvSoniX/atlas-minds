package ir.atlasminds.monolith;

import java.nio.file.Files;
import java.nio.file.Path;
import liquibase.ChecksumVersion;
import liquibase.changelog.ChangeLogParameters;
import liquibase.changelog.DatabaseChangeLog;
import liquibase.parser.ChangeLogParserFactory;
import liquibase.resource.DirectoryResourceAccessor;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AuthChangelogIntegrityTest {
    @Test
    void copiedChangelogsRetainChecksumsAndIdentity() throws Exception {
        Path source = Path.of("src/test/resources/legacy/auth");
        Path target = Path.of("src/main/resources");
        String master = "db/changelog/db.changelog-master.yaml";
        try (var files = Files.walk(source.resolve("db/changelog"))) {
            for (Path file : files.filter(Files::isRegularFile).filter(path -> !path.getFileName().toString().equals("db.changelog-master.yaml")).toList()) {
                assertArrayEquals(Files.readAllBytes(file), Files.readAllBytes(target.resolve(source.relativize(file))));
            }
        }
        try (var originalResources = new DirectoryResourceAccessor(source);
             var relocatedResources = new DirectoryResourceAccessor(target)) {
            DatabaseChangeLog original = ChangeLogParserFactory.getInstance().getParser(master, originalResources)
                    .parse(master, new ChangeLogParameters(), originalResources);
            String relocatedMaster = master;
            DatabaseChangeLog relocated = ChangeLogParserFactory.getInstance().getParser(relocatedMaster, relocatedResources)
                    .parse(relocatedMaster, new ChangeLogParameters(), relocatedResources);
            assertNull(original.getRawLogicalFilePath());
            assertNull(relocated.getRawLogicalFilePath());
            assertFalse(original.getChangeSets().isEmpty());
            assertTrue(relocated.getChangeSets().size() >= original.getChangeSets().size());
            for (int index = 0; index < original.getChangeSets().size(); index++) {
                var before = original.getChangeSets().get(index);
                var after = relocated.getChangeSets().get(index);
                assertEquals(before.getId(), after.getId());
                assertEquals(before.getAuthor(), after.getAuthor());
                assertEquals(before.getFilePath(), after.getFilePath());
                assertEquals(before.generateCheckSum(ChecksumVersion.V9), after.generateCheckSum(ChecksumVersion.V9));
                before.clearCheckSum();
                after.clearCheckSum();
                assertEquals(before.generateCheckSum(ChecksumVersion.V8), after.generateCheckSum(ChecksumVersion.V8));
            }
        }
    }
}
