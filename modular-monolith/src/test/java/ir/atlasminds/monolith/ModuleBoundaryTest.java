package ir.atlasminds.monolith;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ModuleBoundaryTest {
    private static final Pattern DEPENDENCY = Pattern.compile(
            "\\s*ir\\.atlasminds\\.monolith\\.modules\\.(auth|user|admin|consulting)\\.[^ ]+"
                    + "\\s+->\\s+ir\\.atlasminds\\.monolith\\.modules\\.(auth|user|admin|consulting)\\.(\\S+).*");

    @Test
    void compiledModuleDependenciesFollowTheApprovedDirection() throws Exception {
        Path jdeps = Path.of(System.getProperty("java.home"), "bin", "jdeps");
        Process process = new ProcessBuilder(jdeps.toString(), "-verbose:class", "-filter:none", "target/classes")
                .redirectErrorStream(true).start();
        String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        assertEquals(0, process.waitFor(), output);
        for (String line : output.lines().toList()) {
            if (line.stripLeading().startsWith("ir.atlasminds.monolith.modules.admin.")
                    || line.stripLeading().startsWith("ir.atlasminds.monolith.modules.consulting.")) {
                assertFalse(line.contains("-> org.springframework.web.client.")
                        || line.contains("-> org.springframework.web.reactive.function.client.")
                        || line.contains("-> java.net.http.")
                        || line.contains("-> java.net.HttpURLConnection"), line);
            }
            Matcher dependency = DEPENDENCY.matcher(line);
            if (dependency.matches() && !dependency.group(1).equals(dependency.group(2))) {
                assertTrue(dependency.group(1).equals("admin") && dependency.group(2).equals("auth")
                        && dependency.group(3).startsWith("api."), line);
            }
        }
    }
}
