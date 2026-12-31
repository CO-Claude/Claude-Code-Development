/**
 * Read operations for the customerVisionManager component.
 * Record visibility comes from Salesforce sharing. Every query runs in user mode.
 */
public with sharing class CustomerVisionController {
  @TestVisible
  private static final Integer MIN_ACCOUNT_SEARCH_LENGTH = 2;
  @TestVisible
  private static final Integer ACCOUNT_SEARCH_LIMIT = 20;
  @TestVisible
  private static final Integer VISION_PAGE_SIZE = 50;
  private static final Integer MAX_SEARCH_LENGTH = 80;
  private static final String ACCOUNT_ERROR = 'We could not search Accounts. Try again or contact your administrator.';
  private static final String VISION_ERROR = 'We could not load Customer Vision records. Try again or contact your administrator.';

  /**
   * Finds Accounts whose name contains the search text.
   *
   * @param searchTerm Text typed by the user. Fewer than 2 characters returns no matches.
   * @return Up to 20 matches, and whether the user can read Accounts.
   * @throws AuraHandledException when the query fails.
   */
  @AuraEnabled(cacheable=true)
  public static AccountSearchResult searchAccounts(String searchTerm) {
    AccountSearchResult result = new AccountSearchResult();
    if (!Schema.sObjectType.Account.isAccessible()) {
      result.hasAccess = false;
      return result;
    }
    String term = searchTerm == null ? '' : searchTerm.trim();
    if (term.length() < MIN_ACCOUNT_SEARCH_LENGTH) {
      return result;
    }
    String pattern = toContainsPattern(term);
    try {
      result.accounts = [
        SELECT Id, Name
        FROM Account
        WHERE Name LIKE :pattern
        WITH USER_MODE
        ORDER BY Name, Id
        LIMIT :ACCOUNT_SEARCH_LIMIT
      ];
    } catch (QueryException error) {
      throw toUserError(ACCOUNT_ERROR, error);
    }
    return result;
  }

  /**
   * Returns one page of an Account's Customer Vision records, newest first.
   * Pages are keyed on the last record received, so there is no OFFSET ceiling.
   *
   * @param accountId Selected Account.
   * @param searchTerm Optional Customer Vision Number or Customer Name text.
   * @param lastCreatedDate CreatedDate of the last record already shown, or null for the first page.
   * @param lastRecordId Id of the last record already shown, or null for the first page.
   * @return Up to 50 records, whether more exist, and whether the user can read the object.
   * @throws AuraHandledException when the query fails.
   */
  @AuraEnabled
  public static VisionPage getVisions(
    Id accountId,
    String searchTerm,
    Datetime lastCreatedDate,
    Id lastRecordId
  ) {
    VisionPage page = new VisionPage();
    if (!Schema.sObjectType.Customer_Vision__c.isAccessible()) {
      page.hasAccess = false;
      return page;
    }
    if (accountId == null) {
      return page;
    }

    Map<String, Object> binds = new Map<String, Object>{
      'accountId' => accountId,
      'rowLimit' => VISION_PAGE_SIZE + 1
    };
    String soql =
      'SELECT Id, Name, Customer_Name__c, Description__c, Email__c, Phone__c, CreatedDate ' +
      'FROM Customer_Vision__c WHERE Account__c = :accountId';
    String term = searchTerm == null ? '' : searchTerm.trim();
    if (String.isNotBlank(term)) {
      binds.put('pattern', toContainsPattern(term));
      soql += ' AND (Name LIKE :pattern OR Customer_Name__c LIKE :pattern)';
    }
    if (lastCreatedDate != null && lastRecordId != null) {
      binds.put('lastCreatedDate', lastCreatedDate);
      binds.put('lastRecordId', lastRecordId);
      soql +=
        ' AND (CreatedDate < :lastCreatedDate' +
        ' OR (CreatedDate = :lastCreatedDate AND Id < :lastRecordId))';
    }
    soql += ' ORDER BY CreatedDate DESC, Id DESC LIMIT :rowLimit';

    try {
      List<Customer_Vision__c> records = Database.queryWithBinds(
        soql,
        binds,
        AccessLevel.USER_MODE
      );
      page.hasMore = records.size() > VISION_PAGE_SIZE;
      if (page.hasMore) {
        records.remove(VISION_PAGE_SIZE);
      }
      page.records = records;
    } catch (QueryException error) {
      throw toUserError(VISION_ERROR, error);
    }
    return page;
  }

  private static String toContainsPattern(String term) {
    String escaped = term.left(MAX_SEARCH_LENGTH)
      .replace('\\', '\\\\')
      .replace('%', '\\%')
      .replace('_', '\\_');
    return '%' + escaped + '%';
  }

  private static AuraHandledException toUserError(
    String message,
    Exception cause
  ) {
    // The cause is logged by type only, so that no record values reach the logs.
    System.debug(
      LoggingLevel.ERROR,
      'CustomerVisionController: ' + cause.getTypeName()
    );
    AuraHandledException userError = new AuraHandledException(message);
    userError.setMessage(message);
    return userError;
  }

  /** Account search response. */
  public class AccountSearchResult {
    @AuraEnabled
    public Boolean hasAccess = true;
    @AuraEnabled
    public List<Account> accounts = new List<Account>();
  }

  /** One page of Customer Vision records. */
  public class VisionPage {
    @AuraEnabled
    public Boolean hasAccess = true;
    @AuraEnabled
    public Boolean hasMore = false;
    @AuraEnabled
    public List<Customer_Vision__c> records = new List<Customer_Vision__c>();
  }
}
