namespace Backend.Middleware;

// No Content-Security-Policy: the backend only serves JSON and files, so that belongs on the frontend's HTML
public class SecurityHeadersMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        // X-Content-Type-Options: Prevents MIME-type sniffing
        context.Response.Headers.Append("X-Content-Type-Options", "nosniff");

        // X-Frame-Options: Prevents clickjacking by disallowing embedding in iframes
        context.Response.Headers.Append("X-Frame-Options", "DENY");

        // X-XSS-Protection: Disables the legacy XSS filter of older browsers, which could be abused to leak data (OWASP)
        context.Response.Headers.Append("X-XSS-Protection", "0");

        // Referrer-Policy: Controls referrer information sent to other sites
        context.Response.Headers.Append("Referrer-Policy", "strict-origin-when-cross-origin");

        // Permissions-Policy: Disables potentially dangerous browser features
        context.Response.Headers.Append("Permissions-Policy",
            "geolocation=(), microphone=(), camera=(), payment=(), usb=(), accelerometer=(), gyroscope=()");

        await next(context);
    }
}
