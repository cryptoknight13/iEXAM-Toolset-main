(define (problem compiled_problem)
    (:domain compiled_domain)
    (:objects
        access_admin_server - accesstoken
        access_database - accesstoken
        access_dns_server - accesstoken
        access_ftp_server - accesstoken
        access_web_server - accesstoken
        admin-server-1 - adminserver
        apache-http-2-4 - software
        arbitrary_apache_code - code
        arbitrary_code_ftp - code
        arbitrary_code_web - code
        arbitrary_dns_code - code
        arbitrary_microsoft_code - code
        arbitrary_sql_commands - code
        attacker1 - adversary
        avatar_upload_functionality - functionality
        before-2-0-6 - version
        before-and-v1-5-0 - version
        before-v13-0-12 - version
        cpsmysqlusermanager - software
        crafted-dns-response - response
        crafted-http-request - file
        database-server-1 - sqlserver
        direct-request - request
        dns-server-1 - dnsserver
        dnsmasq - software
        dockerd - daemon
        dos_attack - attack
        executable_extension - file
        flaw1 - malsoftware
        ftp-server-1 - ftpserver
        ganglia - software
        gitlab-runner - software
        gmetad - path
        heap-based-buffer-overflow - buffer
        http_sys - config
        internet - connection
        login_page - loginpage
        longpath - pathname
        malicious-server - malserver
        malicious_sql_code - code
        microsoft-exchange - software
        microsoft-windows-8 - software
        mongodb-go-driver - software
        object1 - object
        postgresql - software
        process-path - function
        sensitive_credentials - admindata
        server-side-request-forgery - attack
        server_dot_c - file
        shared-runner - environment
        simple-machines-forum - software
        sqlinjection - file
        stack-based - buffer
        string1 - cstring
        torguard-vpn - software
        unrestricted_file_upload - file
        unspecified_directory - location
        v2-3 - version
        v2-4-17-to-2-4-38 - version
        v2-7-8 - version
        v3-1-1 - version
        v4-8 - version
        v9-3-to-10 - version
        web-server-1 - webserver
        windows-server-2012-gold - version
    )
    (:init
        (access-admin access_admin_server)
        (access-db access_database)
        (access-dns access_dns_server)
        (access-ftp access_ftp_server)
        (access-web access_web_server)
        (admin-attack dos_attack)
        (admin-code arbitrary_apache_code)
        (admin-code-2 arbitrary_microsoft_code)
        (admin-file server_dot_c)
        (admin-function process-path)
        (admin-path gmetad)
        (admin-server admin-server-1)
        (admin-software ganglia)
        (admin-software-2 torguard-vpn)
        (admin-software-3 microsoft-exchange)
        (admin-software-4 apache-http-2-4)
        (admin-version v3-1-1)
        (admin-version-2 v4-8)
        (admin-version-4 v2-4-17-to-2-4-38)
        (attacker attacker1)
        (attacker-with-user-account attacker1)
        (buffer-overflow heap-based-buffer-overflow)
        (buffer-overflow stack-based)
        (configuration http_sys)
        (directory unspecified_directory)
        (dns-attack dos_attack)
        (dns-code arbitrary_dns_code)
        (dns-server dns-server-1)
        (dns-software dnsmasq)
        (exe-file executable_extension)
        (ftp-code arbitrary_code_ftp)
        (ftp-file unrestricted_file_upload)
        (ftp-functionality avatar_upload_functionality)
        (ftp-server ftp-server-1)
        (ftp-software simple-machines-forum)
        (go-object object1)
        (has-connected web-server-1 database-server-1 admin-server-1 ftp-server-1 dns-server-1)
        (information sensitive_credentials)
        (init_change_mode)
        (login-page login_page)
        (longpath longpath)
        (remote-access internet)
        (response-dns crafted-dns-response)
        (specific-cstring string1)
        (sql-attack server-side-request-forgery)
        (sql-code arbitrary_sql_commands)
        (sql-code-2 malicious_sql_code)
        (sql-daemon dockerd)
        (sql-env shared-runner)
        (sql-file sqlinjection)
        (sql-flaw flaw1)
        (sql-malicious-server malicious-server)
        (sql-server database-server-1)
        (sql-software cpsmysqlusermanager)
        (sql-software-2 gitlab-runner)
        (sql-software-3 postgresql)
        (sql-software-5 mongodb-go-driver)
        (sql-version v2-3)
        (sql-version-2 before-v13-0-12)
        (sql-version-3 v9-3-to-10)
        (sql-version-5 before-and-v1-5-0)
        (web-code arbitrary_code_web)
        (web-file crafted-http-request)
        (web-server web-server-1)
        (web-software microsoft-windows-8)
        (web-version windows-server-2012-gold)
    )
    (:goal
        (goal_reached)
    )
)