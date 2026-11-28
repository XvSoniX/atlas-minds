package ir.atlasminds.consulting.security;

import org.springframework.core.convert.converter.Converter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

public final class JwtRoleAuthoritiesConverter implements Converter<Jwt, Collection<GrantedAuthority>> {

    public static final String ROLES_CLAIM = "roles";

    @Override
    public Collection<GrantedAuthority> convert(Jwt jwt) {
        Object rolesObj = jwt.getClaims().get(ROLES_CLAIM);
        if (rolesObj instanceof List<?> list) {
            List<GrantedAuthority> authorities = new ArrayList<>();
            for (Object role : list) {
                if (role != null) {
                    String roleStr = role.toString();
                    if (!roleStr.startsWith("ROLE_")) {
                        authorities.add(new SimpleGrantedAuthority("ROLE_" + roleStr));
                    }
                    authorities.add(new SimpleGrantedAuthority(roleStr));
                }
            }
            return authorities;
        }
        return List.of();
    }
}
