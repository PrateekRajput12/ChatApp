import mongoSanitize from "express-mongo-sanitize";
import xss from "xss-clean";

export function security(app) {
    // prevents NoSQL injection like {"$gt":""}
    app.use(mongoSanitize());

    // basic XSS clean
    app.use(xss());
}