(define (domain netdomain)
    (:requirements :strips :typing)
    (:types node function struct driver system cause adversary)
    
    (:predicates
      (act_mode)
      (init_change_mode)
      (has-service-up-n0 ?Node - node)
      (has-service-up-n1 ?Node - node)
      (has-service-up-n2 ?Node - node)
      (has-service-up-n5 ?Node - node)
      (has-service-up-n6 ?Node - node)
      (has-service-up-n3 ?Node - node)
      (has-service-up-n4 ?Node - node)
      (has-service-up-n7 ?Node - node)
      (has-service-up-n8 ?Node - node)
      (has-service-up-n9 ?Node - node)
      (has-service-up-n10 ?Node - node)
      (has-service-up-n11 ?Node - node)
      (has-service-up-n12 ?Node - node)
      (has-service-up-n13 ?Node - node)
      (has-service-up-n14 ?Node - node)
      (has-attacker ?atk - adversary)
      (can-ping ?Node1 - node ?Node2 - node)
      (has-connection-to ?Node - node)
      (has-access-to-web-server-b-node ?node - node ?atk - adversary)
      (has-access-to-dns-server-b-node ?node - node ?atk - adversary)
      (has-access-to-web-server-a-node ?node - node ?atk - adversary)
      (has-access-to-dns-server-a-node ?node - node ?atk - adversary)
        (exploited-n1 ?Node - node)
        (has-n1-system-1-dot-1 ?system1 - system)
        (has-n1-struct-1-dot-1 ?struct1 - struct)
        (has-n1-function-1-dot-1 ?function1 - function)
        (exploited-n2 ?Node - node)
        (has-n2-system-1-dot-1 ?system1 - system)
        (has-n2-cause-1-dot-1 ?cause1 - cause)
        (has-n2-driver-1-dot-1 ?driver1 - driver)
        (exploited-n3 ?Node - node)
        (has-n3-system-1-dot-1 ?system1 - system)
        (has-n3-driver-1-dot-1 ?driver1 - driver)
        (has-n3-driver-1-dot-2 ?driver2 - driver)
        (has-n3-cause-1-dot-1 ?cause1 - cause)
        (exploited-n4 ?Node - node)
        (has-n4-system-1-dot-1 ?system1 - system)
        (has-n4-driver-1-dot-1 ?driver1 - driver)
        (has-n4-driver-1-dot-2 ?driver2 - driver)
        (has-n4-cause-1-dot-1 ?cause1 - cause)
        (has-n4-cause-1-dot-2 ?cause2 - cause)
        (has-n4-struct-1-dot-1 ?struct1 - struct)
        (exploited-n5 ?Node - node)
        (has-n5-system-1-dot-1 ?system1 - system)
        (has-n5-struct-1-dot-1 ?struct1 - struct)
        (exploited-n6 ?Node - node)
        (has-n6-cause-1-dot-1 ?cause1 - cause)
        (has-n6-driver-1-dot-1 ?driver1 - driver)
        (has-n6-system-1-dot-1 ?system1 - system)
        (exploited-n7 ?Node - node)
        (has-n7-system-1-dot-1 ?system1 - system)
        (has-n7-driver-1-dot-1 ?driver1 - driver)
        (has-n7-cause-1-dot-1 ?cause1 - cause)
        (exploited-n8 ?Node - node)
        (has-n8-system-1-dot-1 ?system1 - system)
        (has-n8-driver-1-dot-1 ?driver1 - driver)
        (has-n8-cause-1-dot-1 ?cause1 - cause)
        (exploited-n9 ?Node - node)
        (has-n9-system-1-dot-1 ?system1 - system)
        (has-n9-driver-1-dot-1 ?driver1 - driver)
        (has-n9-struct-1-dot-1 ?struct1 - struct)
        (has-n9-cause-1-dot-1 ?cause1 - cause)
        (exploited-n10 ?Node - node)
        (has-n10-system-1-dot-1 ?system1 - system)
        (has-n10-driver-1-dot-1 ?driver1 - driver)
        (has-n10-cause-1-dot-1 ?cause1 - cause)
        (has-n10-struct-1-dot-1 ?struct1 - struct)
        (has-n10-function-1-dot-1 ?function1 - function)
        (exploited-n11 ?Node - node)
        (has-n11-system-1-dot-1 ?system1 - system)
        (has-n11-cause-1-dot-1 ?cause1 - cause)
        (has-n11-driver-1-dot-1 ?driver1 - driver)
        (exploited-n12 ?Node - node)
        (has-n12-system-1-dot-1 ?system1 - system)
        (has-n12-struct-1-dot-1 ?struct1 - struct)
        (has-n12-cause-1-dot-1 ?cause1 - cause)
        (has-n12-function-1-dot-1 ?function1 - function)
        (exploited-n13 ?Node - node)
        (has-n13-system-1-dot-1 ?system1 - system)
        (has-n13-driver-1-dot-1 ?driver1 - driver)
        (has-n13-struct-1-dot-1 ?struct1 - struct)
        (has-n13-function-1-dot-1 ?function1 - function)
        (exploited-n14 ?Node - node)
        (has-n14-system-1-dot-1 ?system1 - system)
        (has-n14-driver-1-dot-1 ?driver1 - driver)
        (has-n14-struct-1-dot-1 ?struct1 - struct)
        (has-n14-cause-1-dot-1 ?cause1 - cause)
    )

(:action connectivity-edge-between-web-server-a-and-mail-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n1 ?node1) (has-service-up-n5 ?node2) (can-ping ?node1 ?node2))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-web-server-a-and-mail-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n1 ?node1) (has-service-up-n6 ?node2) (can-ping ?node1 ?node2))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-dns-server-a-and-ftp-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n3 ?node1) (has-service-up-n10 ?node2) (can-ping ?node1 ?node2))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-dns-server-b-and-database-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n4 ?node1) (has-service-up-n7 ?node2) (can-ping ?node1 ?node2))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-dns-server-b-and-ftp-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n4 ?node1) (has-service-up-n10 ?node2) (can-ping ?node1 ?node2))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-mail-server-a-and-database-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n5 ?node1) (has-service-up-n7 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-mail-server-a-and-database-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n5 ?node1) (has-service-up-n8 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-mail-server-a-and-database-server-c
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n5 ?node1) (has-service-up-n9 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-mail-server-b-and-database-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n6 ?node1) (has-service-up-n7 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-mail-server-b-and-database-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n6 ?node1) (has-service-up-n8 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-mail-server-b-and-database-server-c
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n6 ?node1) (has-service-up-n9 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-database-server-a-and-ftp-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n7 ?node1) (has-service-up-n10 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-database-server-a-and-ftp-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n7 ?node1) (has-service-up-n11 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-database-server-a-and-ftp-server-c
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n7 ?node1) (has-service-up-n12 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-database-server-b-and-ftp-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n8 ?node1) (has-service-up-n10 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-database-server-b-and-ftp-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n8 ?node1) (has-service-up-n11 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-database-server-b-and-ftp-server-c
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n8 ?node1) (has-service-up-n12 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-database-server-c-and-ftp-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n9 ?node1) (has-service-up-n10 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-database-server-c-and-ftp-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n9 ?node1) (has-service-up-n11 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-database-server-c-and-ftp-server-c
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n9 ?node1) (has-service-up-n12 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-ftp-server-a-and-admin-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n10 ?node1) (has-service-up-n13 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-ftp-server-a-and-admin-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n10 ?node1) (has-service-up-n14 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-ftp-server-b-and-admin-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n11 ?node1) (has-service-up-n13 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-ftp-server-b-and-admin-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n11 ?node1) (has-service-up-n14 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-ftp-server-c-and-admin-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n12 ?node1) (has-service-up-n13 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-ftp-server-c-and-admin-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n12 ?node1) (has-service-up-n14 ?node2) (can-ping ?node1 ?node2) (has-connection-to ?node1))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-web-server-b-and-mail-server-a
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n2 ?node1) (has-service-up-n5 ?node2) (can-ping ?node1 ?node2))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action connectivity-edge-between-web-server-b-and-mail-server-b
    :parameters (?node1 - node ?node2 - node)
    :precondition (and (act_mode)  (has-service-up-n2 ?node1) (has-service-up-n6 ?node2) (can-ping ?node1 ?node2))
    :effect (and
        (has-connection-to ?node2)
    )
)

(:action attacker-has-access-to-web-server-b
    :parameters (?node - node ?atk - adversary)
    :precondition (and (act_mode)  (has-attacker ?atk) (has-service-up-n2 ?node))
    :effect (and (has-access-to-web-server-b-node ?node ?atk))
)

(:action attacker-has-access-to-dns-server-b
    :parameters (?node - node ?atk - adversary)
    :precondition (and (act_mode)  (has-attacker ?atk) (has-service-up-n4 ?node))
    :effect (and (has-access-to-dns-server-b-node ?node ?atk))
)

(:action attacker-has-access-to-web-server-a
    :parameters (?node - node ?atk - adversary)
    :precondition (and (act_mode)  (has-attacker ?atk) (has-service-up-n1 ?node))
    :effect (and (has-access-to-web-server-a-node ?node ?atk))
)

(:action attacker-has-access-to-dns-server-a
    :parameters (?node - node ?atk - adversary)
    :precondition (and (act_mode)  (has-attacker ?atk) (has-service-up-n3 ?node))
    :effect (and (has-access-to-dns-server-a-node ?node ?atk))
)

(:action attacker-exploit-cve-2015-1635-to-compromise-web-server-a
    :parameters (?node - node ?atk - adversary ?system1 - system ?struct1 - struct ?function1 - function)
    :precondition (and (act_mode) 
        (has-access-to-web-server-a-node ?node ?atk)
        (has-service-up-n1 ?node)
        (has-n1-system-1-dot-1 ?system1)
        (has-n1-struct-1-dot-1 ?struct1)
        (has-n1-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n1 ?node)
    )
)

(:action attacker-exploit-cve-2020-5902-to-compromise-web-server-b
    :parameters (?node - node ?atk - adversary ?system1 - system ?cause1 - cause ?driver1 - driver)
    :precondition (and (act_mode) 
        (has-access-to-web-server-b-node ?node ?atk)
        (has-service-up-n2 ?node)
        (has-n2-system-1-dot-1 ?system1)
        (has-n2-cause-1-dot-1 ?cause1)
        (has-n2-driver-1-dot-1 ?driver1)
    )
    :effect (and
        (exploited-n2 ?node)
    )
)

(:action attacker-exploit-cve-2004-0840-to-compromise-dns-server-a
    :parameters (?node - node ?atk - adversary ?system1 - system ?driver1 - driver ?driver2 - driver ?cause1 - cause)
    :precondition (and (act_mode) 
        (has-access-to-dns-server-a-node ?node ?atk)
        (has-service-up-n3 ?node)
        (has-n3-system-1-dot-1 ?system1)
        (has-n3-driver-1-dot-1 ?driver1)
        (has-n3-driver-1-dot-2 ?driver2)
        (has-n3-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n3 ?node)
    )
)

(:action attacker-exploit-cve-2008-3060-to-compromise-dns-server-b
    :parameters (?node - node ?atk - adversary ?system1 - system ?driver1 - driver ?driver2 - driver ?cause1 - cause ?cause2 - cause ?struct1 - struct)
    :precondition (and (act_mode) 
        (has-access-to-dns-server-b-node ?node ?atk)
        (has-service-up-n4 ?node)
        (has-n4-system-1-dot-1 ?system1)
        (has-n4-driver-1-dot-1 ?driver1)
        (has-n4-driver-1-dot-2 ?driver2)
        (has-n4-cause-1-dot-1 ?cause1)
        (has-n4-cause-1-dot-2 ?cause2)
        (has-n4-struct-1-dot-1 ?struct1)
    )
    :effect (and
        (exploited-n4 ?node)
    )
)

(:action attacker-exploit-cve-2017-14491-to-compromise-mail-server-a-via-web-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?struct1 - struct)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n1 ?node1)
        (exploited-n1 ?node1)
        (has-service-up-n5 ?node2)
        (has-n5-system-1-dot-1 ?system1)
        (has-n5-struct-1-dot-1 ?struct1)
    )
    :effect (and
        (exploited-n5 ?node2)
    )
)

(:action attacker-exploit-cve-2017-14491-to-compromise-mail-server-a-via-web-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?struct1 - struct)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n2 ?node1)
        (exploited-n2 ?node1)
        (has-service-up-n5 ?node2)
        (has-n5-system-1-dot-1 ?system1)
        (has-n5-struct-1-dot-1 ?struct1)
    )
    :effect (and
        (exploited-n5 ?node2)
    )
)

(:action attacker-exploit-cve-2020-1350-to-compromise-mail-server-b-via-web-server-a
    :parameters (?node2 - node ?node1 - node ?cause1 - cause ?driver1 - driver ?system1 - system)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n1 ?node1)
        (exploited-n1 ?node1)
        (has-service-up-n6 ?node2)
        (has-n6-cause-1-dot-1 ?cause1)
        (has-n6-driver-1-dot-1 ?driver1)
        (has-n6-system-1-dot-1 ?system1)
    )
    :effect (and
        (exploited-n6 ?node2)
    )
)

(:action attacker-exploit-cve-2020-1350-to-compromise-mail-server-b-via-web-server-b
    :parameters (?node2 - node ?node1 - node ?cause1 - cause ?driver1 - driver ?system1 - system)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n2 ?node1)
        (exploited-n2 ?node1)
        (has-service-up-n6 ?node2)
        (has-n6-cause-1-dot-1 ?cause1)
        (has-n6-driver-1-dot-1 ?driver1)
        (has-n6-system-1-dot-1 ?system1)
    )
    :effect (and
        (exploited-n6 ?node2)
    )
)

(:action attacker-exploit-cve-2018-1058-to-compromise-database-server-a-via-dns-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n4 ?node1)
        (exploited-n4 ?node1)
        (has-service-up-n7 ?node2)
        (has-n7-system-1-dot-1 ?system1)
        (has-n7-driver-1-dot-1 ?driver1)
        (has-n7-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n7 ?node2)
    )
)

(:action attacker-exploit-cve-2018-1058-to-compromise-database-server-a-via-mail-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n5 ?node1)
        (exploited-n5 ?node1)
        (has-service-up-n7 ?node2)
        (has-n7-system-1-dot-1 ?system1)
        (has-n7-driver-1-dot-1 ?driver1)
        (has-n7-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n7 ?node2)
    )
)

(:action attacker-exploit-cve-2018-1058-to-compromise-database-server-a-via-mail-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n6 ?node1)
        (exploited-n6 ?node1)
        (has-service-up-n7 ?node2)
        (has-n7-system-1-dot-1 ?system1)
        (has-n7-driver-1-dot-1 ?driver1)
        (has-n7-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n7 ?node2)
    )
)

(:action attacker-exploit-cve-2020-13295-to-compromise-database-server-b-via-mail-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n5 ?node1)
        (exploited-n5 ?node1)
        (has-service-up-n8 ?node2)
        (has-n8-system-1-dot-1 ?system1)
        (has-n8-driver-1-dot-1 ?driver1)
        (has-n8-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n8 ?node2)
    )
)

(:action attacker-exploit-cve-2020-13295-to-compromise-database-server-b-via-mail-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n6 ?node1)
        (exploited-n6 ?node1)
        (has-service-up-n8 ?node2)
        (has-n8-system-1-dot-1 ?system1)
        (has-n8-driver-1-dot-1 ?driver1)
        (has-n8-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n8 ?node2)
    )
)

(:action attacker-exploit-cve-2021-20329-to-compromise-database-server-c-via-mail-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?struct1 - struct ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n5 ?node1)
        (exploited-n5 ?node1)
        (has-service-up-n9 ?node2)
        (has-n9-system-1-dot-1 ?system1)
        (has-n9-driver-1-dot-1 ?driver1)
        (has-n9-struct-1-dot-1 ?struct1)
        (has-n9-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n9 ?node2)
    )
)

(:action attacker-exploit-cve-2021-20329-to-compromise-database-server-c-via-mail-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?struct1 - struct ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n6 ?node1)
        (exploited-n6 ?node1)
        (has-service-up-n9 ?node2)
        (has-n9-system-1-dot-1 ?system1)
        (has-n9-driver-1-dot-1 ?driver1)
        (has-n9-struct-1-dot-1 ?struct1)
        (has-n9-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n9 ?node2)
    )
)

(:action attacker-exploit-cve-2013-4465-to-compromise-ftp-server-a-via-dns-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause ?struct1 - struct ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n3 ?node1)
        (exploited-n3 ?node1)
        (has-service-up-n10 ?node2)
        (has-n10-system-1-dot-1 ?system1)
        (has-n10-driver-1-dot-1 ?driver1)
        (has-n10-cause-1-dot-1 ?cause1)
        (has-n10-struct-1-dot-1 ?struct1)
        (has-n10-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n10 ?node2)
    )
)

(:action attacker-exploit-cve-2013-4465-to-compromise-ftp-server-a-via-dns-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause ?struct1 - struct ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n4 ?node1)
        (exploited-n4 ?node1)
        (has-service-up-n10 ?node2)
        (has-n10-system-1-dot-1 ?system1)
        (has-n10-driver-1-dot-1 ?driver1)
        (has-n10-cause-1-dot-1 ?cause1)
        (has-n10-struct-1-dot-1 ?struct1)
        (has-n10-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n10 ?node2)
    )
)

(:action attacker-exploit-cve-2013-4465-to-compromise-ftp-server-a-via-database-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause ?struct1 - struct ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n7 ?node1)
        (exploited-n7 ?node1)
        (has-service-up-n10 ?node2)
        (has-n10-system-1-dot-1 ?system1)
        (has-n10-driver-1-dot-1 ?driver1)
        (has-n10-cause-1-dot-1 ?cause1)
        (has-n10-struct-1-dot-1 ?struct1)
        (has-n10-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n10 ?node2)
    )
)

(:action attacker-exploit-cve-2013-4465-to-compromise-ftp-server-a-via-database-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause ?struct1 - struct ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n8 ?node1)
        (exploited-n8 ?node1)
        (has-service-up-n10 ?node2)
        (has-n10-system-1-dot-1 ?system1)
        (has-n10-driver-1-dot-1 ?driver1)
        (has-n10-cause-1-dot-1 ?cause1)
        (has-n10-struct-1-dot-1 ?struct1)
        (has-n10-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n10 ?node2)
    )
)

(:action attacker-exploit-cve-2013-4465-to-compromise-ftp-server-a-via-database-server-c
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?cause1 - cause ?struct1 - struct ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n9 ?node1)
        (exploited-n9 ?node1)
        (has-service-up-n10 ?node2)
        (has-n10-system-1-dot-1 ?system1)
        (has-n10-driver-1-dot-1 ?driver1)
        (has-n10-cause-1-dot-1 ?cause1)
        (has-n10-struct-1-dot-1 ?struct1)
        (has-n10-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n10 ?node2)
    )
)

(:action attacker-exploit-cve-2018-8206-to-compromise-ftp-server-b-via-database-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?cause1 - cause ?driver1 - driver)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n7 ?node1)
        (exploited-n7 ?node1)
        (has-service-up-n11 ?node2)
        (has-n11-system-1-dot-1 ?system1)
        (has-n11-cause-1-dot-1 ?cause1)
        (has-n11-driver-1-dot-1 ?driver1)
    )
    :effect (and
        (exploited-n11 ?node2)
    )
)

(:action attacker-exploit-cve-2018-8206-to-compromise-ftp-server-b-via-database-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?cause1 - cause ?driver1 - driver)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n8 ?node1)
        (exploited-n8 ?node1)
        (has-service-up-n11 ?node2)
        (has-n11-system-1-dot-1 ?system1)
        (has-n11-cause-1-dot-1 ?cause1)
        (has-n11-driver-1-dot-1 ?driver1)
    )
    :effect (and
        (exploited-n11 ?node2)
    )
)

(:action attacker-exploit-cve-2018-8206-to-compromise-ftp-server-b-via-database-server-c
    :parameters (?node2 - node ?node1 - node ?system1 - system ?cause1 - cause ?driver1 - driver)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n9 ?node1)
        (exploited-n9 ?node1)
        (has-service-up-n11 ?node2)
        (has-n11-system-1-dot-1 ?system1)
        (has-n11-cause-1-dot-1 ?cause1)
        (has-n11-driver-1-dot-1 ?driver1)
    )
    :effect (and
        (exploited-n11 ?node2)
    )
)

(:action attacker-exploit-cve-2020-9365-to-compromise-ftp-server-c-via-database-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?struct1 - struct ?cause1 - cause ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n7 ?node1)
        (exploited-n7 ?node1)
        (has-service-up-n12 ?node2)
        (has-n12-system-1-dot-1 ?system1)
        (has-n12-struct-1-dot-1 ?struct1)
        (has-n12-cause-1-dot-1 ?cause1)
        (has-n12-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n12 ?node2)
    )
)

(:action attacker-exploit-cve-2020-9365-to-compromise-ftp-server-c-via-database-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?struct1 - struct ?cause1 - cause ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n8 ?node1)
        (exploited-n8 ?node1)
        (has-service-up-n12 ?node2)
        (has-n12-system-1-dot-1 ?system1)
        (has-n12-struct-1-dot-1 ?struct1)
        (has-n12-cause-1-dot-1 ?cause1)
        (has-n12-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n12 ?node2)
    )
)

(:action attacker-exploit-cve-2020-9365-to-compromise-ftp-server-c-via-database-server-c
    :parameters (?node2 - node ?node1 - node ?system1 - system ?struct1 - struct ?cause1 - cause ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n9 ?node1)
        (exploited-n9 ?node1)
        (has-service-up-n12 ?node2)
        (has-n12-system-1-dot-1 ?system1)
        (has-n12-struct-1-dot-1 ?struct1)
        (has-n12-cause-1-dot-1 ?cause1)
        (has-n12-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n12 ?node2)
    )
)

(:action attacker-exploit-cve-2009-0241-to-compromise-admin-server-a-via-ftp-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?struct1 - struct ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n10 ?node1)
        (exploited-n10 ?node1)
        (has-service-up-n13 ?node2)
        (has-n13-system-1-dot-1 ?system1)
        (has-n13-driver-1-dot-1 ?driver1)
        (has-n13-struct-1-dot-1 ?struct1)
        (has-n13-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n13 ?node2)
    )
)

(:action attacker-exploit-cve-2009-0241-to-compromise-admin-server-a-via-ftp-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?struct1 - struct ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n11 ?node1)
        (exploited-n11 ?node1)
        (has-service-up-n13 ?node2)
        (has-n13-system-1-dot-1 ?system1)
        (has-n13-driver-1-dot-1 ?driver1)
        (has-n13-struct-1-dot-1 ?struct1)
        (has-n13-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n13 ?node2)
    )
)

(:action attacker-exploit-cve-2009-0241-to-compromise-admin-server-a-via-ftp-server-c
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?struct1 - struct ?function1 - function)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n12 ?node1)
        (exploited-n12 ?node1)
        (has-service-up-n13 ?node2)
        (has-n13-system-1-dot-1 ?system1)
        (has-n13-driver-1-dot-1 ?driver1)
        (has-n13-struct-1-dot-1 ?struct1)
        (has-n13-function-1-dot-1 ?function1)
    )
    :effect (and
        (exploited-n13 ?node2)
    )
)

(:action attacker-exploit-cve-2019-0211-to-compromise-admin-server-b-via-ftp-server-a
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?struct1 - struct ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n10 ?node1)
        (exploited-n10 ?node1)
        (has-service-up-n14 ?node2)
        (has-n14-system-1-dot-1 ?system1)
        (has-n14-driver-1-dot-1 ?driver1)
        (has-n14-struct-1-dot-1 ?struct1)
        (has-n14-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n14 ?node2)
    )
)

(:action attacker-exploit-cve-2019-0211-to-compromise-admin-server-b-via-ftp-server-b
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?struct1 - struct ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n11 ?node1)
        (exploited-n11 ?node1)
        (has-service-up-n14 ?node2)
        (has-n14-system-1-dot-1 ?system1)
        (has-n14-driver-1-dot-1 ?driver1)
        (has-n14-struct-1-dot-1 ?struct1)
        (has-n14-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n14 ?node2)
    )
)

(:action attacker-exploit-cve-2019-0211-to-compromise-admin-server-b-via-ftp-server-c
    :parameters (?node2 - node ?node1 - node ?system1 - system ?driver1 - driver ?struct1 - struct ?cause1 - cause)
    :precondition (and (act_mode) 
        (can-ping ?node1 ?node2)
        (has-service-up-n12 ?node1)
        (exploited-n12 ?node1)
        (has-service-up-n14 ?node2)
        (has-n14-system-1-dot-1 ?system1)
        (has-n14-driver-1-dot-1 ?driver1)
        (has-n14-struct-1-dot-1 ?struct1)
        (has-n14-cause-1-dot-1 ?cause1)
    )
    :effect (and
        (exploited-n14 ?node2)
    )
)

(:action init_change_attacker-has-access-to-web-server-a
    :parameters (?node - node)
    :precondition (and (init_change_mode))
    :effect (and
      (exploited-n1 ?node)
    )
)


(:action init_change_attacker-has-access-to-dns-server-a
    :parameters (?node - node)
    :precondition (and (init_change_mode))
    :effect (and
      (exploited-n3 ?node)
    )
)


(:action flip
    :parameters ()
    :precondition (and (init_change_mode))
    :effect (and
      (act_mode)
      (not (init_change_mode))
    )
)

)