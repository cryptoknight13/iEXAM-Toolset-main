(define (problem netproblem)
    (:domain netdomain)
    (:objects 
        web-server-a - node
        web-server-b - node
        mail-server-a - node
        mail-server-b - node
        dns-server-a - node
        dns-server-b - node
        database-server-a - node
        database-server-b - node
        database-server-c - node
        ftp-server-a - node
        ftp-server-b - node
        ftp-server-c - node
        admin-server-a - node
        admin-server-b - node
        windows-7-spi-or-windows-server-2008-r2-spi-or-windows-8-or-windows-8-dot-1-or-windows-server-2012-gold-or-windows-server-2012-r2 - system
        http-requests - struct
        http-dot-system - function
        big-ip-15-dot-0-dot-0-15-dot-1-dot-0-dot-3-or-14-dot-1-dot-0-14-dot-1-dot-2-dot-5-or-13-dot-1-dot-0-13-dot-1-dot-3-dot-3-or-12-dot-1-dot-0-12-dot-1-dot-5-dot-1-and-11-dot-6-dot-1-11-dot-6-dot-5-dot-1 - system
        undisclosed-pages - cause
        mui-configuration-utility - driver
        windows-xp-64-bit-edition-or-windows-server-2003-or-windows-server-2003-64-bit-edition-or-exchange-server-2003-or-exchange-routing-engine-component - system
        smtp-component - driver
        exchange-routing-engine-component - driver
        malicious-dns-response-message-with-improper-length-values - cause
        v-webmail-1-dot-5-dot-0 - system
        login-page-includes-local-dot-hooks-dot-php - driver
        session-id-validation - driver
        malformed-input-in-login-page - cause
        invalid-session-id - cause
        installation-path-disclosure-in-error-message - struct
        dnsmasq-before-2-dot-78 - system
        dns-response - struct
        improper-request-handling - cause
        request-handling - driver
        windows-dns-server - system
        postgresql-9-dot-3-through-10 - system
        query-behavior-modification - driver
        allowed-user-to-modify-query-behavior - cause
        gitlab-runner-before-13-dot-0-dot-12-or-13-dot-1-dot-6-or-13-dot-2-dot-3 - system
        shared-runner-dockerd-replacement - driver
        replacing-dockerd-with-malicious-server - cause
        mongodb-go-driver-up-to-and-including-1-dot-5-dot-0 - system
        bson - driver
        marshalling-go-objects - struct
        specific-cstrings-input-not-properly-validated - cause
        simple-machines-forum-before-2-dot-0-dot-6-or-2-dot-1 - system
        avatar-upload-functionality - driver
        uploading-file-with-executable-extension - cause
        direct-request - struct
        file-in-an-unspecified-directory - function
        windows-7-or-8-or-8-dot-1-or-10-or-windows-server-2012-or-2008-or-2012-or-2008-r2-or-2012-r2-or-2016-or-10 - system
        improper-handling-of-ftp-connections - cause
        ftp-connection-handling - driver
        pure-ftpd-1-dot-0-dot-49 - system
        utils-dot-c - struct
        out-of-bounds-read-in-pure_strcmp - cause
        pure_strcmp-function - function
        ganglia-3-dot-1-dot-1 - system
        gmetad-slash-server-dot-c - driver
        long-pathname-request-to-gmetad-service - struct
        process_path-function - function
        apache-http-server-2-dot-4-dot-17-to-2-dot-4-dot-38 - system
        mpm-event-worker-or-prefork - driver
        less-privileged-child-processes-or-threads - struct
        manipulating-the-scoreboard - cause
        attacker1 - adversary
    )

    (:init
        (has-service-up-n1 web-server-a)
        (has-service-up-n2 web-server-b)
        (has-service-up-n5 mail-server-a)
        (has-service-up-n6 mail-server-b)
        (has-service-up-n3 dns-server-a)
        (has-service-up-n4 dns-server-b)
        (has-service-up-n7 database-server-a)
        (has-service-up-n8 database-server-b)
        (has-service-up-n9 database-server-c)
        (has-service-up-n10 ftp-server-a)
        (has-service-up-n11 ftp-server-b)
        (has-service-up-n12 ftp-server-c)
        (has-service-up-n13 admin-server-a)
        (has-service-up-n14 admin-server-b)
        (has-attacker attacker1)
        (can-ping web-server-a mail-server-a)
        (can-ping web-server-a mail-server-b)
        (can-ping dns-server-a ftp-server-a)
        (can-ping dns-server-b database-server-a)
        (can-ping dns-server-b ftp-server-a)
        (can-ping mail-server-a database-server-a)
        (can-ping mail-server-a database-server-b)
        (can-ping mail-server-a database-server-c)
        (can-ping mail-server-b database-server-a)
        (can-ping mail-server-b database-server-b)
        (can-ping mail-server-b database-server-c)
        (can-ping database-server-a ftp-server-a)
        (can-ping database-server-a ftp-server-b)
        (can-ping database-server-a ftp-server-c)
        (can-ping database-server-b ftp-server-a)
        (can-ping database-server-b ftp-server-b)
        (can-ping database-server-b ftp-server-c)
        (can-ping database-server-c ftp-server-a)
        (can-ping database-server-c ftp-server-b)
        (can-ping database-server-c ftp-server-c)
        (can-ping ftp-server-a admin-server-a)
        (can-ping ftp-server-a admin-server-b)
        (can-ping ftp-server-b admin-server-a)
        (can-ping ftp-server-b admin-server-b)
        (can-ping ftp-server-c admin-server-a)
        (can-ping ftp-server-c admin-server-b)
        (can-ping web-server-b mail-server-a)
        (can-ping web-server-b mail-server-b)
        (has-n1-system-1-dot-1 windows-7-spi-or-windows-server-2008-r2-spi-or-windows-8-or-windows-8-dot-1-or-windows-server-2012-gold-or-windows-server-2012-r2)
        (has-n1-struct-1-dot-1 http-requests)
        (has-n1-function-1-dot-1 http-dot-system)
        (has-n2-system-1-dot-1 big-ip-15-dot-0-dot-0-15-dot-1-dot-0-dot-3-or-14-dot-1-dot-0-14-dot-1-dot-2-dot-5-or-13-dot-1-dot-0-13-dot-1-dot-3-dot-3-or-12-dot-1-dot-0-12-dot-1-dot-5-dot-1-and-11-dot-6-dot-1-11-dot-6-dot-5-dot-1)
        (has-n2-cause-1-dot-1 undisclosed-pages)
        (has-n2-driver-1-dot-1 mui-configuration-utility)
        (has-n3-system-1-dot-1 windows-xp-64-bit-edition-or-windows-server-2003-or-windows-server-2003-64-bit-edition-or-exchange-server-2003-or-exchange-routing-engine-component)
        (has-n3-driver-1-dot-1 smtp-component)
        (has-n3-driver-1-dot-2 exchange-routing-engine-component)
        (has-n3-cause-1-dot-1 malicious-dns-response-message-with-improper-length-values)
        (has-n4-system-1-dot-1 v-webmail-1-dot-5-dot-0)
        (has-n4-driver-1-dot-1 login-page-includes-local-dot-hooks-dot-php)
        (has-n4-driver-1-dot-2 session-id-validation)
        (has-n4-cause-1-dot-1 malformed-input-in-login-page)
        (has-n4-cause-1-dot-2 invalid-session-id)
        (has-n4-struct-1-dot-1 installation-path-disclosure-in-error-message)
        (has-n5-system-1-dot-1 dnsmasq-before-2-dot-78)
        (has-n5-struct-1-dot-1 dns-response)
        (has-n6-cause-1-dot-1 improper-request-handling)
        (has-n6-driver-1-dot-1 request-handling)
        (has-n6-system-1-dot-1 windows-dns-server)
        (has-n7-system-1-dot-1 postgresql-9-dot-3-through-10)
        (has-n7-driver-1-dot-1 query-behavior-modification)
        (has-n7-cause-1-dot-1 allowed-user-to-modify-query-behavior)
        (has-n8-system-1-dot-1 gitlab-runner-before-13-dot-0-dot-12-or-13-dot-1-dot-6-or-13-dot-2-dot-3)
        (has-n8-driver-1-dot-1 shared-runner-dockerd-replacement)
        (has-n8-cause-1-dot-1 replacing-dockerd-with-malicious-server)
        (has-n9-system-1-dot-1 mongodb-go-driver-up-to-and-including-1-dot-5-dot-0)
        (has-n9-driver-1-dot-1 bson)
        (has-n9-struct-1-dot-1 marshalling-go-objects)
        (has-n9-cause-1-dot-1 specific-cstrings-input-not-properly-validated)
        (has-n10-system-1-dot-1 simple-machines-forum-before-2-dot-0-dot-6-or-2-dot-1)
        (has-n10-driver-1-dot-1 avatar-upload-functionality)
        (has-n10-cause-1-dot-1 uploading-file-with-executable-extension)
        (has-n10-struct-1-dot-1 direct-request)
        (has-n10-function-1-dot-1 file-in-an-unspecified-directory)
        (has-n11-system-1-dot-1 windows-7-or-8-or-8-dot-1-or-10-or-windows-server-2012-or-2008-or-2012-or-2008-r2-or-2012-r2-or-2016-or-10)
        (has-n11-cause-1-dot-1 improper-handling-of-ftp-connections)
        (has-n11-driver-1-dot-1 ftp-connection-handling)
        (has-n12-system-1-dot-1 pure-ftpd-1-dot-0-dot-49)
        (has-n12-struct-1-dot-1 utils-dot-c)
        (has-n12-cause-1-dot-1 out-of-bounds-read-in-pure_strcmp)
        (has-n12-function-1-dot-1 pure_strcmp-function)
        (has-n13-system-1-dot-1 ganglia-3-dot-1-dot-1)
        (has-n13-driver-1-dot-1 gmetad-slash-server-dot-c)
        (has-n13-struct-1-dot-1 long-pathname-request-to-gmetad-service)
        (has-n13-function-1-dot-1 process_path-function)
        (has-n14-system-1-dot-1 apache-http-server-2-dot-4-dot-17-to-2-dot-4-dot-38)
        (has-n14-driver-1-dot-1 mpm-event-worker-or-prefork)
        (has-n14-struct-1-dot-1 less-privileged-child-processes-or-threads)
        (has-n14-cause-1-dot-1 manipulating-the-scoreboard)
    )

    (:goal
        (and
            (exploited-n1 web-server-a)
            (exploited-n2 web-server-b)
            (exploited-n5 mail-server-a)
            (exploited-n6 mail-server-b)
            (exploited-n3 dns-server-a)
            (exploited-n4 dns-server-b)
            (exploited-n7 database-server-a)
            (exploited-n8 database-server-b)
            (exploited-n9 database-server-c)
            (exploited-n10 ftp-server-a)
            (exploited-n11 ftp-server-b)
            (exploited-n12 ftp-server-c)
            (exploited-n13 admin-server-a)
            (exploited-n14 admin-server-b)
        )
    )
)