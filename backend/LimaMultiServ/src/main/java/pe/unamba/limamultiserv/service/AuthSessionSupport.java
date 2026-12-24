package pe.unamba.limamultiserv.service;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import pe.unamba.limamultiserv.dto.UsuarioSesionResponse;

public final class AuthSessionSupport {
    private static final String USER_ATTRIBUTE = AuthSessionSupport.class.getName() + ".user";

    private AuthSessionSupport() {}

    public static void start(HttpServletRequest request, UsuarioSesionResponse user) {
        HttpSession previousSession = request.getSession(false);
        if (previousSession != null) {
            previousSession.invalidate();
        }
        request.getSession(true).setAttribute(USER_ATTRIBUTE, user);
    }

    public static UsuarioSesionResponse current(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null) {
            return null;
        }
        Object user = session.getAttribute(USER_ATTRIBUTE);
        return user instanceof UsuarioSesionResponse sessionUser ? sessionUser : null;
    }

    public static void clear(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }
}
